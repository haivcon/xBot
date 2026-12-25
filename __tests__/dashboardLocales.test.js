const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = path.join(__dirname, '../dashboard/xBot/src');
const read = file => fs.readFileSync(path.join(src, file), 'utf8');
function flatten(obj, prefix = '', result = {}) {
    for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'string') result[prefix + key] = value;
        else flatten(value, prefix + key + '.', result);
    }
    return result;
}

function catalog(lang) {
    const source = read('i18n/' + lang + '.js').replace(/^export default /, 'const messages = ');
    return flatten(vm.runInNewContext(source + '\nmessages'));
}

const english = catalog('en');
const variables = text => (text.match(/\{\{\w+\}\}/g) || []).sort().join(',');

test.each(['vi', 'zh', 'ko', 'ru', 'id'])('%s covers the English dashboard and preserves interpolation', lang => {
    const locale = catalog(lang);
    const missing = Object.keys(english).filter(key => !locale[key]?.trim());
    expect(missing).toEqual([]);
    expect(Object.keys(english).filter(key => variables(english[key]) !== variables(locale[key]))).toEqual([]);
});

test('literal dashboard translation calls resolve without relying on default text', () => {
    // These labels are composed by translation() as the lazy locale loads.
    const runtime = new Set(['nineRouter.models', 'markets', 'alertsOffline', 'alertsUseMain', 'readOnlyTrading']
        .map(key => 'dashboard.' + key));
    const missing = new Set();
    for (const file of fs.readdirSync(src, { recursive: true }).filter(name => name.endsWith('.jsx'))) {
        for (const [, key] of read(file).matchAll(/\b(?:t|tr)\(\s*['"]((?:dashboard|shared|widget)\.[\w.-]+)['"]\s*[,)]/g)) {
            if (!english[key] && !runtime.has(key) && key !== 'dashboard.install') missing.add(key);
        }
    }
    expect([...missing]).toEqual([]);
});

test('landing footer keeps bot links without personal social profiles', () => {
    const landing = read('pages/LandingPage.jsx');
    expect(landing).not.toMatch(/config\.dev(?:Twitter|Telegram)|@haivcon/);
    expect(landing).toContain('config.botTelegram');
    expect(landing).toContain('config.botTwitter');
});

test('audit errors show a translated failure instead of simulated activity', () => {
    const audit = read('pages/owner/AuditLogPage.jsx');
    expect(audit).not.toContain('generateSampleLogs');
    expect(audit).toContain("t('dashboard.auditLog.loadFailed')");
    const icons = audit.match(/const ACTION_ICONS = \{([^}]+)\}/)[1];
    for (const [, action] of icons.matchAll(/\b(\w+):/g)) {
        if (action !== 'default') expect(english['dashboard.auditLog.' + action]).toBeTruthy();
    }
});
