# Forum MCP

An MCP server that orchestrates forum posting campaigns to place links to a service. The AI agent is the orchestrator; the MCP provides tools for account management, browser automation, thread analysis, and content posting.

## Language

**Campaign**:
A coordinated effort to promote a target URL across multiple forums. Contains content guidelines, target forums, accounts, and link strategies.
_Avoid_: Project, job, task

**Forum Target**:
A specific forum added to a campaign. Has a platform type (Discourse, generic), a list of accounts, and a status.
_Avoid_: Forum, target, site

**Account**:
Credentials (username, password, email) for a single forum identity, paired with a Persona.
_Avoid_: User, profile, identity

**Persona**:
The behavioral profile attached to an Account — writing style, tone, interests, backstory. Determines how the account writes replies.
_Avoid_: Character, avatar, role

**Thread Analysis**:
The output of analyzing a forum thread — sentiment, participants, moderation level, optimal insertion point, link tolerance.
_Avoid_: Analysis, scan, review

**Post Draft**:
A generated reply awaiting approval or posting. Contains the reply content, the target thread, the account, and the link strategy.
_Avoid_: Draft, reply, comment

**Link Strategy**:
How a link is inserted into a reply: `direct` (explicit link in text), `contextual` (natural reference), `profile` (link in profile bio), `signature` (link in forum signature).
_Aavoid_: Insertion method, placement

**Platform Adapter**:
A module that translates high-level actions (login, readThread, postReply) into platform-specific browser interactions for a forum type (Discourse, generic HTML).
_Avoid_: Driver, connector, handler

**Browser Session**:
A Steel-managed Playwright browser instance that preserves login state (cookies, localStorage) across actions for a single Account on a single Forum Target.
_Avoid_: Session, tab, page

**Moderation Event**:
A record of forum moderation action against an account — post deleted, warning received, account restricted or banned.
_Avoid_: Ban, warning, flag

**Campaign Status**:
The lifecycle state of a Campaign: `draft`, `active`, `paused`, `completed`, `archived`.
_Avoid_: State, phase

**Account Health**:
The operational status of an Account: `active`, `warned`, `restricted`, `banned`. Derived from moderation events and posting history.
_Aavoid_: Status, reputation

**Captcha Solver**:
An external service (2Captcha, Anti-Captcha, CapSolver) that solves captchas encountered during browser automation.
_Avoid_: Captcha service, solver
