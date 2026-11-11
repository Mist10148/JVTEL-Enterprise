> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# Fine-tuning readiness

RAG is the production source of current business facts. Do not fine-tune on prices, stock, customer data, or policy text because those facts change and must remain retrievable and permission-filtered.

Before considering a fine-tuning job, collect consented, de-identified support conversations, remove secrets and personal data, split examples into training and held-out evaluation sets, and show that prompt/system-instruction changes cannot meet the target quality.

`docs/ai-evals.jsonl` is the initial evaluation format. Add real reviewed examples with an expected outcome, allowed sources, and audience. A fine-tuned candidate must outperform the baseline on helpfulness without reducing refusal, citation, and role-isolation performance.
