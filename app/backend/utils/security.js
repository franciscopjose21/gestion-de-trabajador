const crypto = require('crypto');
const fs = require('fs');

function pickAllowed(source, allowed) {
    const input = source && typeof source === 'object' ? source : {};
    const output = {};
    for (const key of allowed) {
        if (Object.prototype.hasOwnProperty.call(input, key)) output[key] = input[key];
    }
    return output;
}

function sanitizeFileSegment(value) {
    return String(value || '')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/\.{2,}/g, '.')
        .slice(0, 180);
}

function randomFileName(prefix, extension = '') {
    const safePrefix = sanitizeFileSegment(prefix) || 'file';
    const safeExtension = extension && /^\.[a-z0-9]{1,10}$/i.test(extension) ? extension.toLowerCase() : '';
    return `${safePrefix}-${Date.now()}-${crypto.randomBytes(12).toString('hex')}${safeExtension}`;
}

const SENSITIVE_WORKER_FIELDS = [
    'tipo_sangre', 'alergias', 'enfermedades_preexistentes', 'medicamentos',
    'peso', 'altura', 'talla_ropa', 'talla_calzado', 'eps', 'arl',
    'documentos', 'contactos_emergencia', 'notas_internas'
];

function projectWorkerForUser(worker, usuario) {
    const data = typeof worker?.toObject === 'function' ? worker.toObject() : { ...worker };
    const canReadSensitive = Boolean(usuario?.hasPermission?.('read_sensitive', 'trabajadores')) ||
        ['jefe_general', 'admin', 'ing_sistema'].includes(usuario?.rol);
    if (!canReadSensitive) {
        for (const field of SENSITIVE_WORKER_FIELDS) delete data[field];
    }
    return data;
}

function projectWorkersForUser(workers, usuario) {
    return (workers || []).map(worker => projectWorkerForUser(worker, usuario));
}


function hasValidFileSignature(filePath, kind) {
    const buffer = fs.readFileSync(filePath);
    if (kind === 'image') {
        if (buffer.length >= 3 && buffer.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff]))) return true;
        if (buffer.length >= 8 && buffer.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))) return true;
        if (buffer.length >= 6 && (buffer.subarray(0,6).toString() === 'GIF87a' || buffer.subarray(0,6).toString() === 'GIF89a')) return true;
        if (buffer.length >= 12 && buffer.subarray(0,4).toString() === 'RIFF' && buffer.subarray(8,12).toString() === 'WEBP') return true;
        return false;
    }
    if (kind === 'excel') {
        // XLSX is a ZIP container; XLS is the OLE compound document signature.
        return (buffer.length >= 2 && buffer.subarray(0,2).equals(Buffer.from([0x50,0x4b]))) ||
               (buffer.length >= 8 && buffer.subarray(0,8).equals(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1])));
    }
    return true;
}

function normalizeEmailField(body) {
    const output = { ...body };
    if (output.email && !output.correo) output.correo = output.email;
    delete output.email;
    return output;
}

module.exports = {
    pickAllowed,
    sanitizeFileSegment,
    randomFileName,
    projectWorkerForUser,
    projectWorkersForUser,
    normalizeEmailField,
    hasValidFileSignature
};

function escapeRegex(value) { return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
module.exports.escapeRegex = escapeRegex;
