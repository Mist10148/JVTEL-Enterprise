-- Set the public Messenger and Facebook destinations supplied for JVTEL.
-- Preserve any non-placeholder links already configured by the business owner.
begin;

update businesses
set messenger_url = case
        when messenger_url is null
          or lower(rtrim(messenger_url, '/')) in ('https://m.me', 'https://www.messenger.com')
        then 'https://m.me/cybercellphoneaccs'
        else messenger_url
    end,
    facebook_url = case
        when facebook_url is null
          or lower(rtrim(facebook_url, '/')) in ('https://facebook.com', 'https://www.facebook.com', 'https://fb.com', 'https://www.fb.com')
        then 'https://www.facebook.com/cybercellphoneaccs'
        else facebook_url
    end
where id = 1;

commit;
