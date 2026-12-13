// Apify Actor entry point. Zero external dependencies:
// input is read from the default key-value store and results are pushed
// to the default dataset through the Apify API, using the environment
// variables injected by the platform. Locally (no Apify env), it reads
// INPUT.json from ./storage/key_value_stores/default/ if present and
// prints results as JSON lines.

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { collectContacts, processContacts } from './whatsapp.js';

const API_BASE = process.env.APIFY_API_BASE_URL || 'https://api.apify.com';
const TOKEN = process.env.APIFY_TOKEN || '';
const KV_STORE_ID = process.env.ACTOR_DEFAULT_KEY_VALUE_STORE_ID
    || process.env.APIFY_DEFAULT_KEY_VALUE_STORE_ID || '';
const DATASET_ID = process.env.ACTOR_DEFAULT_DATASET_ID
    || process.env.APIFY_DEFAULT_DATASET_ID || '';
const IS_ON_APIFY = Boolean(KV_STORE_ID && DATASET_ID);

const MAX_CONTACTS = 10000;
const PUSH_BATCH_SIZE = 500;

async function readInput() {
    if (IS_ON_APIFY) {
        const url = `${API_BASE}/v2/key-value-stores/${KV_STORE_ID}/records/INPUT`;
        const response = await fetch(url, {
            headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
        });
        if (response.status === 404) return {};
        if (!response.ok) {
            throw new Error(`Failed to read Actor input (HTTP ${response.status})`);
        }
        return (await response.json()) ?? {};
    }
    const localInputPath = 'storage/key_value_stores/default/INPUT.json';
    if (existsSync(localInputPath)) {
        return JSON.parse(await readFile(localInputPath, 'utf8'));
    }
    return {};
}

async function pushResults(results) {
    if (!IS_ON_APIFY) {
        for (const result of results) console.log(JSON.stringify(result));
        return;
    }
    const url = `${API_BASE}/v2/datasets/${DATASET_ID}/items`;
    for (let i = 0; i < results.length; i += PUSH_BATCH_SIZE) {
        const batch = results.slice(i, i + PUSH_BATCH_SIZE);
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
            },
            body: JSON.stringify(batch),
        });
        if (!response.ok) {
            throw new Error(`Failed to push results to dataset (HTTP ${response.status})`);
        }
    }
}

async function main() {
    const input = await readInput();
    const contacts = collectContacts(input).slice(0, MAX_CONTACTS);

    if (contacts.length === 0) {
        console.log('No contacts provided. Fill "Contacts (one per line)" or the JSON contacts field.');
        return;
    }

    const results = processContacts(contacts, {
        message: input.message ?? '',
        defaultDdd: input.defaultDdd ?? '',
        removeDuplicates: input.removeDuplicates !== false,
    });

    await pushResults(results);

    const valid = results.filter((r) => r.valid).length;
    console.log(`Processed ${results.length} contacts: ${valid} valid, ${results.length - valid} invalid.`);
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
