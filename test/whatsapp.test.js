import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    normalizeBrazilianPhone,
    buildContactResult,
    parseContactsText,
    processContacts,
    collectContacts,
} from '../src/whatsapp.js';

test('mobile with punctuation and name', () => {
    const r = buildContactResult(
        { name: 'Maria Silva', phone: '(11) 98765-4321' },
        { message: 'Olá {name}! Tudo bem?' },
    );
    assert.equal(r.valid, true);
    assert.equal(r.phoneE164, '+5511987654321');
    assert.equal(r.ddd, '11');
    assert.equal(r.phoneType, 'mobile');
    assert.equal(r.formattedPhone, '(11) 98765-4321');
    assert.equal(
        r.whatsappLink,
        'https://wa.me/5511987654321?text=Ol%C3%A1%20Maria%20Silva!%20Tudo%20bem%3F',
    );
});

test('country code +55 and 0055', () => {
    assert.deepEqual(normalizeBrazilianPhone('+55 21 97654-3210'), { ddd: '21', subscriber: '976543210' });
    assert.deepEqual(normalizeBrazilianPhone('0055 85 98888-7777'), { ddd: '85', subscriber: '988887777' });
});

test('trunk 0 and carrier code', () => {
    assert.deepEqual(normalizeBrazilianPhone('0 11 98765-4321'), { ddd: '11', subscriber: '987654321' });
    assert.deepEqual(normalizeBrazilianPhone('0 21 11 98765-4321'), { ddd: '11', subscriber: '987654321' });
});

test('landline is valid and typed as landline', () => {
    const r = buildContactResult({ phone: '(85) 3232-1010' });
    assert.equal(r.valid, true);
    assert.equal(r.phoneType, 'landline');
    assert.equal(r.whatsappLink, 'https://wa.me/558532321010');
    assert.equal(r.message, null);
});

test('subscriber only with default DDD', () => {
    const r = buildContactResult({ phone: '98765-4321' }, { defaultDdd: '11' });
    assert.equal(r.valid, true);
    assert.equal(r.phoneE164, '+5511987654321');
});

test('subscriber only without default DDD is invalid', () => {
    const r = buildContactResult({ phone: '98765-4321' });
    assert.equal(r.valid, false);
    assert.match(r.error, /Missing DDD/);
});

test('invalid DDD, old mobile and bad lengths are rejected', () => {
    assert.match(buildContactResult({ phone: '(10) 98765-4321' }).error, /Invalid DDD/);
    assert.match(buildContactResult({ phone: '(11) 8765-4321' }).error, /missing the leading 9/);
    assert.equal(buildContactResult({ phone: '123' }).valid, false);
    assert.equal(buildContactResult({ phone: '' }).valid, false);
    assert.equal(buildContactResult({ phone: '(11) 18765-4321' }).valid, false);
});

test('parseContactsText handles name separators and plain phones', () => {
    const contacts = parseContactsText('Maria Silva; (11) 98765-4321\nJoão, 21976543210\n85988887777\n');
    assert.deepEqual(contacts, [
        { name: 'Maria Silva', phone: '(11) 98765-4321' },
        { name: 'João', phone: '21976543210' },
        { phone: '85988887777' },
    ]);
});

test('duplicates are removed by default, invalid rows kept', () => {
    const results = processContacts([
        { name: 'A', phone: '11987654321' },
        { name: 'B', phone: '+55 (11) 98765-4321' },
        { name: 'C', phone: '123' },
    ]);
    assert.equal(results.length, 2);
    assert.equal(results[0].name, 'A');
    assert.equal(results[1].valid, false);
});

test('collectContacts merges text and JSON inputs', () => {
    const contacts = collectContacts({
        contactsText: 'Maria; 11987654321',
        contacts: [{ name: 'João', phone: '21976543210' }, { name: 'NoPhone' }],
    });
    assert.equal(contacts.length, 2);
});
