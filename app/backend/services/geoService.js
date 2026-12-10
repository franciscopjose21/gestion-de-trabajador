const https = require('https');

/** Geolocalizacion opcional: solo para eventos de seguridad, nunca en cada request. */
async function getGeoLocation(ip) {
    if (!ip || ['127.0.0.1', '::1', '0.0.0.0'].includes(ip) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(ip)) return null;
    return new Promise((resolve) => {
        const req = https.get(`https://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city,lat,lon,isp,org`, { timeout: 2500 }, (res) => {
            let body = '';
            res.on('data', c => body += c);
            res.on('end', () => {
                try {
                    const data = JSON.parse(body);
                    resolve(data.status === 'success' ? {
                        country: data.country, region: data.regionName, city: data.city,
                        lat: data.lat, lon: data.lon, isp: data.isp, org: data.org
                    } : null);
                } catch (_) { resolve(null); }
            });
        });
        req.on('error', () => resolve(null));
        req.on('timeout', () => { req.destroy(); resolve(null); });
    });
}
module.exports = { getGeoLocation };
