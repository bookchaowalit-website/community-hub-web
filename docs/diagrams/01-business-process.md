# 01 — Business process (As-Is / To-Be)

Community Hub คือไดเรกทอรีห้องชุมชน (Discord, ฟอรัม ฯลฯ) ส่วนตัวที่เก็บใน localStorage ของเบราว์เซอร์: เพิ่มห้องพร้อมลิงก์ http(s) ค้นหา เปลี่ยนสถานะ ลบ และ export/import สำรองเป็น JSON ไม่มีฟอรัมหรือบัญชี และ `/api/mcp` มี `describe_directory` กับ `validate_room` ที่ไม่เห็นข้อมูลของผู้เยี่ยมชม

Last reviewed: 2026-11-28 · commit `f17c21e`

## As-Is (จากโค้ดวันนี้)

```mermaid
flowchart LR
  PUSH["push to main"] --> CI["CI: shared Node workflow + security scan"]
  PUSH -->|"Vercel Git link builds main, production updates when the build succeeds, verified 2026-11-28"| VERCEL["Vercel project"]
  VERCEL -->|"production = main HEAD de6729e, latest deploy a Vercel CLI redeploy of main, verified 2026-11-28"| SITE["live site"]
  SITE --> PAGE["app/page.tsx client page, as in main"]
  PAGE --> LOAD{"localStorage community-v1 readable?"}
  LOAD -->|"no, bad JSON or blocked"| SEED["1 seed room: Discord"]
  LOAD -->|yes| LIST["parseStoredChannels: repair state, dates, overlong text; drop bad ids"]
  SEED --> VIEW["search name or description, open a room"]
  LIST --> VIEW
  VIEW --> ADD{"createChannel: name filled, link empty or absolute http(s)?"}
  ADD -->|"no or unsafe link"| FERR["form error, nothing written"]
  ADD -->|yes| WRITE["new room saved, max 80 and 280 chars"]
  VIEW --> ST["change state or Remove with Undo: setStatus, restoreChannel"]
  ST --> WRITE
  VIEW --> EXP["Export versioned JSON backup"]
  VIEW --> IMP["Import file: validated, merged by id"]
  IMP -->|"invalid file, or no new ids: existing rooms kept"| IERR["status notice, nothing written"]
  IMP -->|"valid with new ids"| WRITE
  WRITE --> STALE["no storage listener: other open tabs keep their copy until reload and may overwrite"]
  WRITE -->|"storage blocked or full"| MEM["kept in memory for this visit only"]
  SRV["server request error: instrumentation onRequestError"] -. "only if DSN set, same scrub" .-> SENTRY
  PAGE -. "error, only if NEXT_PUBLIC_SENTRY_DSN set" .-> SENTRY["Sentry, errors only: beforeSend drops request, user, breadcrumbs, extra, stack vars and URL queries"]
  MCPCALL["MCP client POST /api/mcp"] --> MCP{"respondToMcpRequest in lib/mcp.ts"}
  MCP -->|"describe_directory"| DESC["storage notes, limits, seed room"]
  MCP -->|"validate_room"| VAL["same createChannel rules: invalid link gives valid false in result"]
  VAL -->|"missing or wrong-type title"| TOOLERR["result isError true, not a JSON-RPC error"]
  MCP -->|"unknown tool or method"| RPCERR["JSON-RPC error"]
```

Sources: `app/page.tsx`, `lib/channels.ts`, `lib/use-stored-state.ts`, `lib/mcp.ts`, `app/api/mcp/route.ts`, `lib/sentry.ts`, `lib/site.ts`, `PRODUCT.md`, `docs/UPGRADE-PLAN.md`

ข้อเท็จจริงสำคัญจากโค้ด:

- ไม่มีฟอรัม บอร์ด โปรไฟล์ หรือการดูแล; ล้างข้อมูลไซต์ลบไดเรกทอรี เว้นแต่ export ไว้ (`PRODUCT.md`)
- ชนิดข้อผิดพลาดของ import แต่ละแบบไม่ได้อ่านจากโค้ดโดยละเอียด [ต้องยืนยัน]
- ข้อยกเว้นของ "อยู่ในเบราว์เซอร์เท่านั้น": ถ้าตั้ง `NEXT_PUBLIC_SENTRY_DSN` รายงานข้อผิดพลาดที่ผ่าน `scrubEvent` ใน `lib/sentry.ts` จะถูกส่งไป Sentry; ไม่ส่ง tracing หรือ replay

## To-Be

To-Be จาก `docs/UPGRADE-PLAN.md` §Backlog (ไม่มี diagram ใหม่):

- P2: แก้ชื่อ คำอธิบาย และลิงก์ในที่เดิม (ปัจจุบันแก้ได้เฉพาะสถานะ)
- P1 (ยังอยู่ใน backlog): ยืนยัน canonical domain และตั้ง `NEXT_PUBLIC_SITE_URL`; แยก JSX ใน `app/page.tsx` เป็นคอมโพเนนต์ย่อย

## Gap

| ID | As-Is → To-Be | Status | Owner | Evidence |
|---|---|---|---|---|
| G1 | push ไป main ไม่ deploy (Vercel link ชี้ repo เดิม deploy ด้วย CLI) → Vercel Git เชื่อม repo นี้ push แล้ว deploy | done | owner | `PRODUCT.md` §Live URL and deploy state (owner action D9, เขียนไว้ 2026-10-23); Vercel API 2026-11-28: project `bookchaowalit-community-frontend` Git link → `bookchaowalit-website/community-hub-web`, production branch `main` |
| G2 | แก้ได้เฉพาะสถานะ → แก้ชื่อ คำอธิบาย ลิงก์ในที่เดิม | todo | claude | `docs/UPGRADE-PLAN.md` §Backlog P2 |
| G3 | canonical domain ตั้งเป็นค่าเริ่มต้นในโค้ด แต่ backlog ยังเขียน P1 ว่าให้ยืนยัน → owner ยืนยันโดเมนและ env | decide | owner | `lib/site.ts` (`DEFAULT_SITE_URL` community.bookchaowalit.com); `docs/UPGRADE-PLAN.md` §Backlog P1 |
| G4 | แยก JSX ใน `app/page.tsx` เป็นคอมโพเนนต์ย่อย (ยังไม่ยืนยันว่าทำแล้ว) → ตรวจแล้วปิดหรือทำต่อ | todo | claude | `docs/UPGRADE-PLAN.md` §Backlog P1 [ต้องยืนยัน] |

## Open questions

- เรื่อง deploy ไม่มีคำถามค้าง: Vercel Git link ชี้ repo นี้ branch `main` (ตรวจ 2026-11-28) production = main HEAD de6729e
