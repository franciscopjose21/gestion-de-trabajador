const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const checks = [];
function ok(name, condition, detail='') { checks.push({name, pass:Boolean(condition), detail}); }
const plugin = fs.readFileSync(path.join(root,'plugins','tenantPlugin.js'),'utf8');
ok('Tenant query forced', plugin.includes('query.where({ tenantId })'));
ok('Tenant save forced', plugin.includes('this.tenantId = tenantId'));
ok('Tenant update forced', plugin.includes('update.$set = { ...(update.$set || {}), tenantId }'));
ok('updateMany tenant protected', plugin.includes("'updateMany'"));
for (const f of ['Trabajador.js','Lugar.js','Asignacion.js','Nomina.js']) {
  const s=fs.readFileSync(path.join(root,'models',f),'utf8');
  ok(`${f} has tenant unique index`, s.includes('tenantId: 1') && s.includes('{ unique: true }'));
}
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
ok('Request body limit', app.includes("express.json({ limit: config.limits.requestBodyLimit"));
ok('Refresh limiter', app.includes("/api/auth/refresh-token', refreshLimiter"));
ok('Forgot password limiter', app.includes("/api/auth/forgot-password', forgotPasswordLimiter"));
ok('Duplicate key 409', app.includes("DUPLICATE_KEY"));
ok('CastError 400', app.includes("INVALID_IDENTIFIER"));
const migration=fs.readFileSync(path.join(root,'scripts','migrate-tenant-indexes.js'),'utf8');
ok('Index migration exists', migration.includes('syncIndexes'));
const auth=fs.readFileSync(path.join(root,'routes','auth.js'),'utf8');
ok('Login timing hardening', auth.includes("await bcrypt.compare(password, '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy')"));
const usuario=fs.readFileSync(path.join(root,'models','Usuario.js'),'utf8');
ok('Session history bounded', usuario.includes('this.sessionHistory.length > 100'));
ok('Refresh tokens bounded', usuario.includes('const maxTokens = 10'));
const tenantMig=fs.readFileSync(path.join(root,'scripts','migrate-tenants.js'),'utf8');
ok('Tenant migration sets tenantId', tenantMig.includes('tenantId: process.env.DEFAULT_TENANT_ID'));
console.table(checks); process.exit(checks.every(x=>x.pass)?0:1);
