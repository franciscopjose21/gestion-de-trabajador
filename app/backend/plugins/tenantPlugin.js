const { getTenantId } = require('../services/tenantContext');

function enforceTenantQuery(query, tenantId) {
    if (!tenantId) return;
    const current = query.getQuery ? query.getQuery() : {};
    // Nunca aceptar un tenantId enviado por el cliente cuando existe un tenant de sesión.
    query.where({ tenantId });
}

function tenantPlugin(schema) {
    if (!schema.path('tenantId')) schema.add({ tenantId: { type: String, index: true, trim: true } });

    ['find','findOne','findOneAndUpdate','findOneAndDelete','findOneAndReplace','countDocuments','distinct','deleteMany','updateMany'].forEach(hook => {
        schema.pre(hook, function(next) {
            const tenantId = getTenantId();
            enforceTenantQuery(this, tenantId);
            if (tenantId && typeof this.getUpdate === 'function') {
                const update = this.getUpdate();
                if (update && typeof update === 'object') {
                    delete update.tenantId;
                    if (update.$set) delete update.$set.tenantId;
                    if (update.$setOnInsert) update.$setOnInsert.tenantId = tenantId;
                    update.$set = { ...(update.$set || {}), tenantId };
                    this.setUpdate(update);
                }
            }
            next();
        });
    });

    schema.pre('aggregate', function(next) {
        const tenantId = getTenantId();
        if (tenantId) {
            const pipeline = this.pipeline();
            pipeline.unshift({ $match: { tenantId } });
        }
        next();
    });

    schema.pre('save', function(next) {
        const tenantId = getTenantId();
        if (tenantId) {
            // La identidad de tenant viene de la sesión, nunca del documento enviado.
            this.tenantId = tenantId;
        }
        next();
    });
}

module.exports = tenantPlugin;
