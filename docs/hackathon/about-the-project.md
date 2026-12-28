## Inspiration

Among families with young children, every missed school run becomes a group chat. Someone asks *"can anyone do Thursday?"*, and forty messages later one parent says yes. Half the replies are people explaining why they can't, which tells everyone a bit more about their week than they meant to share.

Voice assistants already know our calendars, but each one works for a single household and can't talk to the next. So I asked: **what if my Alexa could quietly ask the Parks' Alexa, agree a fair swap, and come back with one proposal for me to approve?** Nobody sends a group text, and nobody's calendar leaves their house.

## What it does

A parent says one sentence: *"I can't take Maya to soccer on Thursday. Can you sort it out?"*

1. The assistant contacts the households the family trusts, starting with whoever owes them the most favours.
2. Each household's assistant checks its **own** calendar and replies with a signed offer: a decline (no reason given), an unconditional favour, or a swap such as *"we'll take Thursday if you take our Tuesday club run."*
3. Each family gets one card: *the Parks take Thursday; the Ahmads take Tuesday.* Nothing is agreed until **both** families approve, by voice or on the card.
4. Both calendars and both favour ledgers update together, and a wire panel shows every message that crossed between the houses.

## How I built it

Every household runs its **own MCP server** (Node.js 24, TypeScript, Streamable HTTP) with four tools (`find_help`, `negotiation_status`, `respond_to_proposal` and `ledger`) and a `ui://` MCP App, so Alexa+ shows interactive cards instead of plain speech. Each household keeps its state in its own SQLite file.

Households communicate **only through offers**, defined in a standalone library I open-sourced as [`between-protocol`](https://github.com/Abrar5510/between-protocol):

- a strict Zod schema that **rejects unknown fields**, so an offer cannot carry a calendar entry, a name or a location. It holds only a task label, a start time, a duration and the exchange requested;
- **Ed25519 signatures** over the raw request bytes;
- a mandatory expiry and a clock-skew tolerance of $|t_{\text{sent}} - t_{\text{now}}| \le 5\ \text{min}$;
- at most $3$ counter-offers per thread, so every negotiation is guaranteed to end.

**The favour ledger.** Each household $A$ keeps a balance $b_A(B)$ for each trusted household $B$, where a positive balance means $B$ owes $A$. When $B$ covers one of $A$'s runs:

$$
\Delta b_A(B) =
\begin{cases}
-1 + 1 = 0 & \text{for a swap (}A\text{ covers one of }B\text{'s runs in return)} \\
-1 & \text{for an unconditional favour}
\end{cases}
$$

$B$ records the opposite change, so for every pair the invariant

$$
b_A(B) + b_B(A) = 0
$$

holds on both sides, even though neither household can read the other's database. Both commits run in one SQLite transaction and are idempotent, so replaying a message never counts a favour twice.

**Choosing a deal.** The engine collects the offers and ranks them by $b_A(B)$, largest first, so a household that owes us is asked before one we already owe. On the responding side, a household that owes the requester $(b < 0)$ leads with a plain yes; otherwise it proposes a swap first, built only from slots its own calendar shows as free. An optional chooser backed by Claude on Amazon Bedrock can *rank* these legal moves but cannot *create* new ones. A wrong choice can be suboptimal, but never unsafe.

Since Alexa+ development add-ons are visible only to the developer's own account, I built a **simulated Alexa+ page** that hosts the real MCP App through the `ext-apps` AppBridge and talks to the same MCP server a real device would. That let me run two households side by side. Everything is covered by 29 automated checks, from protocol unit tests to a four-server end-to-end run and Playwright suites that drive both households in a real browser.

## Challenges I faced

- **One Alexa account, two families.** The whole idea depends on two households, but a development-stage add-on reaches only one account. The simulator solved that, but it meant building an MCP App *host* from the type definitions alone, because the host side of the bridge isn't documented anywhere else.
- **A slow reply is not a refusal.** On a cold CI runner, the negotiation once reported *"Nobody could take the soccer run"* while its own feed showed two offers. The collection window had closed a few hundred milliseconds before the replies arrived. More than 30 local runs never reproduced it. The fix made "no help yet" revisable, so a late offer reopens the decision. A regression test now forces the race with a $5\ \text{ms}$ window and $60\ \text{ms}$ deliveries.
- **Signatures vs. the framework.** The MCP Express helper parses request bodies before my code sees them, so it can't verify a signature over the raw bytes. I mounted the peer endpoint on a plain Express app instead.
- **Green tests, broken page.** Every server-side test passed while the simulator page failed to load, because of an absolute asset path. Since then I don't trust a demo I haven't opened in a real browser, which is why the Playwright suites exist.
- **No cloud credits.** The AWS credits ran out before I could request them, so the Bedrock chooser is implemented and type-checked but has never run. The deterministic rules chooser ships, and the demo needs no cloud account at all.
- **One public link.** Two ngrok tunnels on a free account silently claimed the same domain, so I wrote a small path router that serves both households behind a single URL for judging.

## What I learned

- **Privacy is easiest to guarantee in the schema.** I didn't need to trust each agent to keep secrets: the wire format simply has no field for a secret. A strict schema enforces privacy better than a policy does.
- **Agents should negotiate, not decide.** Limiting the model to ranking legal moves, keeping a deterministic engine underneath, and requiring two-sided human approval is what makes it safe to let an assistant act for a family.
- **Distributed bugs only show up on slow machines.** Timing assumptions that hold on a warm laptop fail on a cold runner. Any collect-then-decide step in an agent protocol has to accept late answers.
- **MCP Apps change what a voice assistant can be.** A proposal card with real Yes and No buttons, backed by the same tool calls as a spoken answer, made the experience feel trustworthy rather than magical.

I kept a 22-entry friction log of everything I ran into along the way, which is included with the submission as product feedback.
