# How the chatbot works

MSMease has two chatbots that share the same simple design:

| Bot | Where | Who can use it | Endpoint |
|---|---|---|---|
| Public chatbot | Every page of the shop website | Anyone | `POST /api/ai/chatbot.php` |
| Staff assistant | Floating button on admin pages | Signed-in staff | `POST /api/ai/assistant.php` |

All of the logic is in one file: [`src/SimpleRag.php`](../src/SimpleRag.php). [`src/Gemini.php`](../src/Gemini.php) sends the prompt to Google Gemini.

## The idea: RAG in three steps

RAG stands for **Retrieval-Augmented Generation**. Instead of letting the AI guess, we first look up the right information in our own database and give it to the AI along with the question.

```
 Question: "How much is the iPhone 15?"
        │
        ▼
 1. RETRIEVE   Load facts from the database and keep the 5 that share the most words
               with the question.
        │       → "iPhone 15 by Apple (128GB, Black, New). Price: PHP 49,990.00. ..."
        ▼
 2. AUGMENT    Build a prompt: instructions + those facts + the question.
        │
        ▼
 3. GENERATE   Gemini writes a short answer using ONLY those facts.
        │
        ▼
 Answer: "The iPhone 15 (128GB) is PHP 49,990.00. It has a 7-day replacement period at JVTEL
          and a 1-year manufacturer's warranty at the brand's service center."
```

### 1. Retrieve (keyword search)

A **fact** is one short sentence built from a database row, for example a FAQ, a product, a repair starting price or the store hours.

Product warranty wording follows JVTEL's policy: `warranty_days` is the period JVTEL handles, and a brand-new item also mentions the 1-year manufacturer warranty at the brand's service center. Products whose stock isn't tracked (non-gadgets) are described as "available in store, ask us for current stock".

`SimpleRag::words()` cleans text: it lowercases it, removes punctuation, skips common words such as "what", "the" and "your", and removes a trailing "s" so "phones" matches "phone".

`SimpleRag::search()` gives each fact **one point for every question word it contains**, sorts by score, and keeps the top 5. Facts with zero points are dropped.

There are no embeddings and no vector database. That keeps the code short and easy to explain. The trade-off is that the question needs at least one word in common with a fact: "When do you open?" works because the store-hours fact says "open", but a question with completely different wording may not match.

### 2. Augment (build the prompt)

`SimpleRag::buildPrompt()` lists the matching facts and then the question:

```
Facts:
- iPhone 15 by Apple (128GB, Black, New). Price: PHP 49,990.00. 7-day replacement period at JVTEL, subject to inspection. 1-year manufacturer's warranty at the brand's service center. Availability: in stock.

Question: How much is the iPhone 15?
```

The instructions tell Gemini to answer only from the facts, keep it short, and say it doesn't know rather than invent prices or policies.

### 3. Generate (Gemini)

`Gemini::generate()` sends the instructions and the prompt to Gemini and returns its text answer.

## What each bot knows

A bot can only repeat what is in its facts, so **choosing the facts is the privacy control**.

| Facts | Public chatbot | Staff: cashier | Staff: owner / manager |
|---|---|---|---|
| Shop name, address, hours, contact details | ✓ | ✓ | ✓ |
| Published FAQs, repair services and repair starting prices (`repair_services` setting) | ✓ | ✓ | ✓ |
| Published products: price, warranty, in stock / out of stock | ✓ | ✓ | ✓ |
| Every tracked product's SKU, stock count and reorder point | | ✓ | ✓ |
| Today's sales count and total | | | ✓ |
| Cost prices, customers, staff | never | never | never |

Other staff roles get the same facts as the public chatbot.

The server chooses the facts based on which endpoint was called and the signed-in user's role from the PHP session. Nothing the browser sends can change that.

## When things go wrong

| Situation | What the bot does |
|---|---|
| No fact matches the question | Skips Gemini, says it doesn't know, and shows a "Contact JVTEL" link (Messenger or the Contact page) |
| No `GEMINI_API_KEY`, no internet, or a Gemini error | Shows the best matching fact as the answer |
| More than 20 messages in 10 minutes from one browser session | Replies "Please wait a few minutes" (`AI_MESSAGES_PER_WINDOW`, `AI_WINDOW_SECONDS`) |

Each question is answered on its own. The bot does not remember earlier messages.

## Setup

1. Get a key at <https://aistudio.google.com/app/apikey>.
2. Put it in `.env` as `GEMINI_API_KEY=...`. The key stays on the server and is never sent to the browser.
3. To teach the bot something new, add a published FAQ or publish a product. Nothing needs to be re-indexed.

## Test

```bash
php tests/simple_rag_test.php
```

This checks word cleaning, ranking, the prompt, the fallback without a key, and that public facts never contain cost prices.
