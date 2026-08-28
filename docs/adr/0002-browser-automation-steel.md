# Browser automation via Steel

We chose MegaClaw's Steel infrastructure (Playwright → Steel → Chrome) for browser automation, with proxy rotation handled by Steel. This avoids IP bans by leveraging Steel's proxy pool and fingerprint management. Browser sessions are created per-account per-forum-target and persist login state (cookies, localStorage) in the DB across campaign runs.
