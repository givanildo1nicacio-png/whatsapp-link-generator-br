# WhatsApp Link Generator for Brazil

Turn a list of Brazilian phone numbers into ready-to-use **WhatsApp click-to-chat links** (`wa.me`) in bulk — with validation, formatting and an optional personalized message for each contact.

Perfect for sales teams, customer support, delivery updates, appointment reminders and any business that talks to Brazilian customers on WhatsApp.

## What it does

- Validates Brazilian numbers: checks the **DDD (area code)** against the official list and verifies mobile (9 digits starting with 9) and landline (8 digits starting with 2–5) formats.
- Accepts messy input: `+55`, `0055`, trunk `0`, carrier codes, spaces, parentheses and dashes are all normalized automatically.
- Generates a `https://wa.me/55...` link per contact, optionally with a **pre-filled message** — use `{name}` to personalize it per contact.
- Flags invalid numbers with a clear error reason instead of silently dropping them, so you can clean your contact list.
- Removes duplicates automatically (optional).
- Processes up to **10,000 contacts per run**, in seconds.

## Input

| Field | Description |
| --- | --- |
| **Contacts (one per line)** | One contact per line: just the phone, or `Name; phone` / `Name, phone`. Example: `Maria Silva; (11) 98765-4321` |
| **Contacts (JSON, optional)** | Alternative: `[{"name": "Maria Silva", "phone": "11987654321"}]` |
| **Message template (optional)** | Pre-filled WhatsApp message. `{name}` is replaced by the contact name. |
| **Default DDD (optional)** | Area code applied to numbers given without one, e.g. `11`. |
| **Remove duplicate numbers** | Repeated numbers appear only once (default: on). |

### Example input

```text
Maria Silva; (11) 98765-4321
João Santos; +55 21 97654-3210
(85) 3232-1010
```

Message template: `Olá {name}! Tudo bem?`

## Output

Results are saved to the run's dataset (downloadable as JSON, CSV, Excel and more):

```json
{
  "name": "Maria Silva",
  "inputPhone": "(11) 98765-4321",
  "valid": true,
  "error": null,
  "phoneE164": "+5511987654321",
  "ddd": "11",
  "phoneType": "mobile",
  "formattedPhone": "(11) 98765-4321",
  "whatsappLink": "https://wa.me/5511987654321?text=Ol%C3%A1%20Maria%20Silva!%20Tudo%20bem%3F",
  "message": "Olá Maria Silva! Tudo bem?"
}
```

Invalid numbers come back with `"valid": false` and an `error` explaining why (invalid DDD, missing digit, old mobile format without the leading 9, etc.).

## Notes

- A valid format does not guarantee the number has an active WhatsApp account — the link simply opens a chat if it does.
- Landline numbers are accepted and marked as `"phoneType": "landline"`; many Brazilian businesses use WhatsApp Business on landlines.
- This Actor only generates links. It does not send messages, so there is no risk of your number being banned for bulk sending. Always message people who expect to hear from you.

## Pricing

Pay per result: you only pay for the contacts processed. Invalid rows are included so you can audit your list — remove obviously broken numbers before running to save costs.
