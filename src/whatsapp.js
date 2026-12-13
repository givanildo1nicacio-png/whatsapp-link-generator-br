// Brazilian phone validation/formatting and wa.me link generation.
// Pure logic, no external dependencies.

const VALID_DDDS = new Set([
    11, 12, 13, 14, 15, 16, 17, 18, 19, // SP
    21, 22, 24, // RJ
    27, 28, // ES
    31, 32, 33, 34, 35, 37, 38, // MG
    41, 42, 43, 44, 45, 46, // PR
    47, 48, 49, // SC
    51, 53, 54, 55, // RS
    61, // DF
    62, 64, // GO
    63, // TO
    65, 66, // MT
    67, // MS
    68, // AC
    69, // RO
    71, 73, 74, 75, 77, // BA
    79, // SE
    81, 87, // PE
    82, // AL
    83, // PB
    84, // RN
    85, 88, // CE
    86, 89, // PI
    91, 93, 94, // PA
    92, 97, // AM
    95, // RR
    96, // AP
    98, 99, // MA
]);

export function isValidDdd(ddd) {
    return VALID_DDDS.has(Number(ddd));
}

/**
 * Normalizes a raw Brazilian phone string to { ddd, subscriber } digits.
 * Accepts +55 / 0055 country code, trunk 0, carrier selection code (CSP),
 * punctuation, and subscriber-only numbers when defaultDdd is given.
 * Returns { ddd, subscriber } or { error }.
 */
export function normalizeBrazilianPhone(rawPhone, defaultDdd = '') {
    let digits = String(rawPhone ?? '').replace(/\D/g, '');
    if (!digits) return { error: 'Empty phone number' };

    // International prefix 0055...
    if (digits.startsWith('0055')) digits = digits.slice(4);
    // Country code 55 + DDD + subscriber (12 or 13 digits)
    else if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
        digits = digits.slice(2);
    }
    // Trunk 0, optionally followed by carrier code (CSP) + DDD + subscriber
    if (digits.startsWith('0')) {
        digits = digits.slice(1);
        if (digits.length === 12 || digits.length === 13) digits = digits.slice(2); // drop CSP
    }

    // Subscriber only (8 or 9 digits): needs a default DDD
    if (digits.length === 8 || digits.length === 9) {
        const ddd = String(defaultDdd ?? '').replace(/\D/g, '');
        if (!ddd) return { error: 'Missing DDD (area code) and no default DDD was provided' };
        digits = ddd + digits;
    }

    if (digits.length !== 10 && digits.length !== 11) {
        return { error: `Invalid length: expected DDD + 8 or 9 digits, got ${digits.length} digits` };
    }

    const ddd = digits.slice(0, 2);
    const subscriber = digits.slice(2);

    if (!isValidDdd(ddd)) return { error: `Invalid DDD (area code): ${ddd}` };

    if (subscriber.length === 9) {
        if (!subscriber.startsWith('9')) {
            return { error: 'Invalid mobile number: 9-digit numbers must start with 9' };
        }
    } else {
        const first = subscriber[0];
        if (first >= '6' && first <= '9') {
            return { error: 'Looks like an old mobile number missing the leading 9' };
        }
        if (first < '2' || first > '5') {
            return { error: 'Invalid landline number: 8-digit numbers must start with 2-5' };
        }
    }

    return { ddd, subscriber };
}

export function formatBrazilianPhone(ddd, subscriber) {
    const splitAt = subscriber.length - 4;
    return `(${ddd}) ${subscriber.slice(0, splitAt)}-${subscriber.slice(splitAt)}`;
}

export function renderMessage(template, name) {
    if (!template) return '';
    return String(template)
        .replaceAll('{{name}}', name ?? '')
        .replaceAll('{name}', name ?? '')
        .replace(/\s+/g, ' ')
        .replace(/\s+([!?,.;:])/g, '$1')
        .trim();
}

/**
 * Builds one output row for a contact { name?, phone }.
 */
export function buildContactResult(contact, { message = '', defaultDdd = '' } = {}) {
    const name = (contact?.name ?? '').toString().trim();
    const inputPhone = (contact?.phone ?? '').toString().trim();
    const normalized = normalizeBrazilianPhone(inputPhone, defaultDdd);

    if (normalized.error) {
        return {
            name: name || null,
            inputPhone,
            valid: false,
            error: normalized.error,
            phoneE164: null,
            ddd: null,
            phoneType: null,
            formattedPhone: null,
            whatsappLink: null,
            message: null,
        };
    }

    const { ddd, subscriber } = normalized;
    const international = `55${ddd}${subscriber}`;
    const rendered = renderMessage(message, name);
    const whatsappLink = rendered
        ? `https://wa.me/${international}?text=${encodeURIComponent(rendered)}`
        : `https://wa.me/${international}`;

    return {
        name: name || null,
        inputPhone,
        valid: true,
        error: null,
        phoneE164: `+${international}`,
        ddd,
        phoneType: subscriber.length === 9 ? 'mobile' : 'landline',
        formattedPhone: formatBrazilianPhone(ddd, subscriber),
        whatsappLink,
        message: rendered || null,
    };
}

/**
 * Parses the textarea format: one contact per line,
 * either "phone", "Name; phone" or "Name, phone".
 */
export function parseContactsText(text) {
    if (!text) return [];
    return String(text)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const separator = line.includes(';') ? ';' : (line.includes(',') ? ',' : null);
            if (!separator) return { phone: line };
            const idx = line.lastIndexOf(separator);
            const name = line.slice(0, idx).trim();
            const phone = line.slice(idx + 1).trim();
            // If the part after the separator has no digits, treat the whole line as phone.
            if (!/\d/.test(phone)) return { phone: line };
            return { name, phone };
        });
}

export function processContacts(contacts, options = {}) {
    const { removeDuplicates = true } = options;
    const results = [];
    const seen = new Set();
    for (const contact of contacts) {
        const result = buildContactResult(contact, options);
        if (removeDuplicates && result.valid) {
            if (seen.has(result.phoneE164)) continue;
            seen.add(result.phoneE164);
        }
        results.push(result);
    }
    return results;
}

export function collectContacts(input = {}) {
    const fromText = parseContactsText(input.contactsText);
    const fromJson = Array.isArray(input.contacts)
        ? input.contacts
            .filter((c) => c && (c.phone !== undefined && c.phone !== null && String(c.phone).trim() !== ''))
            .map((c) => ({ name: c.name, phone: c.phone }))
        : [];
    return [...fromText, ...fromJson];
}
