const { AsyncLocalStorage } = require('async_hooks');
const storage = new AsyncLocalStorage();
function runWithTenant(tenantId, callback) { return storage.run({ tenantId }, callback); }
function getTenantId() { return storage.getStore()?.tenantId || null; }
module.exports = { runWithTenant, getTenantId };
