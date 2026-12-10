/**
 * ============================================
 *  Sistema de Gestion - SERVICIO DE EMAIL
 * ============================================
 * MEJORA: EnvÃ­o de correos con templates,
 *         verificaciÃ³n de email, recuperaciÃ³n,
 *         notificaciones de seguridad
 * ============================================
 */

const nodemailer = require('nodemailer');
const config = require('../config/config');
const fs = require('fs');
const path = require('path');

// ============================================
// CONFIGURACIÃ“N DEL TRANSPORTE
// ============================================

let transporter = null;

/**
 * Inicializar transporter de nodemailer
 */
function initTransporter() {
    if (transporter) return transporter;

    const { host, port, secure, user, pass } = config.email;

    // Verificar configuraciÃ³n
    if (!user || !pass) {
        console.warn('âš ï¸  Email no configurado. Las notificaciones por correo no funcionarÃ¡n.');
        return null;
    }

    transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
            user,
            pass
        },
        tls: {
            rejectUnauthorized: false
        },
        pool: true,
        maxConnections: 5,
        rateLimit: true
    });

    // Verificar conexiÃ³n
    transporter.verify((error) => {
        if (error) {
            console.error('âŒ Error en configuraciÃ³n de email:', error.message);
        } else {
            console.log('âœ… Email configurado correctamente');
        }
    });

    return transporter;
}

// ============================================
// TEMPLATES DE EMAIL
// ============================================

/**
 * Template base para emails
 */
function getBaseTemplate(content, title = 'Sistema de Gestion') {
    return `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${title}</title>
            <style>
                body {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    background-color: #f8fafc;
                    margin: 0;
                    padding: 0;
                    color: #0f172a;
                }
                .container {
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 40px 20px;
                    background-color: #ffffff;
                    border-radius: 16px;
                    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
                    margin-top: 40px;
                    margin-bottom: 40px;
                }
                .header {
                    text-align: center;
                    padding-bottom: 24px;
                    border-bottom: 2px solid #f1f5f9;
                    margin-bottom: 24px;
                }
                .header .logo {
                    font-size: 32px;
                    font-weight: 800;
                    color: #0f172a;
                }
                .header .logo span {
                    color: #f59e0b;
                }
                .header .subtitle {
                    color: #64748b;
                    font-size: 14px;
                    margin-top: 4px;
                }
                .content {
                    padding: 20px 0;
                    line-height: 1.7;
                    color: #334155;
                }
                .content h1 {
                    color: #0f172a;
                    font-size: 24px;
                    font-weight: 700;
                    margin-bottom: 16px;
                }
                .content p {
                    margin-bottom: 16px;
                    font-size: 15px;
                }
                .button {
                    display: inline-block;
                    padding: 14px 32px;
                    background: linear-gradient(135deg, #f59e0b, #d97706);
                    color: #ffffff !important;
                    text-decoration: none;
                    border-radius: 12px;
                    font-weight: 600;
                    font-size: 16px;
                    margin: 16px 0;
                    transition: all 0.3s ease;
                }
                .button:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 25px rgba(245, 158, 11, 0.4);
                }
                .button-secondary {
                    background: linear-gradient(135deg, #4f46e5, #3730a3);
                }
                .button-secondary:hover {
                    box-shadow: 0 8px 25px rgba(79, 70, 229, 0.4);
                }
                .divider {
                    height: 1px;
                    background: #e2e8f0;
                    margin: 24px 0;
                }
                .footer {
                    text-align: center;
                    color: #94a3b8;
                    font-size: 12px;
                    padding-top: 24px;
                    border-top: 1px solid #f1f5f9;
                    margin-top: 24px;
                }
                .footer a {
                    color: #4f46e5;
                    text-decoration: none;
                }
                .footer a:hover {
                    text-decoration: underline;
                }
                .warning-box {
                    background: #fef3c7;
                    border-left: 4px solid #f59e0b;
                    padding: 16px;
                    border-radius: 8px;
                    margin: 16px 0;
                    font-size: 14px;
                }
                .success-box {
                    background: #d1fae5;
                    border-left: 4px solid #10b981;
                    padding: 16px;
                    border-radius: 8px;
                    margin: 16px 0;
                    font-size: 14px;
                }
                .code-box {
                    background: #f1f5f9;
                    padding: 16px;
                    border-radius: 8px;
                    font-family: 'Courier New', monospace;
                    font-size: 18px;
                    text-align: center;
                    letter-spacing: 4px;
                    margin: 16px 0;
                    color: #0f172a;
                    font-weight: 700;
                }
                @media (max-width: 480px) {
                    .container { padding: 24px 16px; margin-top: 20px; margin-bottom: 20px; }
                    .button { display: block; text-align: center; }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">ðŸ—ï¸ Gestor-de-Trabajadores<span>v14</span></div>
                    <div class="subtitle">Sistema de GestiÃ³n de Trabajadores</div>
                </div>
                <div class="content">
                    ${content}
                </div>
                <div class="footer">
                    <p>
                        &copy; ${new Date().getFullYear()} Sistema de Gestion. Todos los derechos reservados.<br>
                        <a href="${config.baseUrl}">${config.baseUrl}</a>
                    </p>
                    <p style="margin-top: 8px; font-size: 11px; color: #cbd5e1;">
                        Este correo fue enviado automÃ¡ticamente. Por favor no responder a este mensaje.
                    </p>
                </div>
            </div>
        </body>
        </html>
    `;
}

/**
 * Template: VerificaciÃ³n de email
 */
function getVerificationTemplate(usuario, verificationUrl) {
    const content = `
        <h1>Â¡Bienvenido a Sistema de Gestion!</h1>
        <p>Hola <strong>${usuario.nombre}</strong>,</p>
        <p>Gracias por registrarte en Sistema de Gestion. Para completar tu registro y comenzar a usar la plataforma, necesitas verificar tu direcciÃ³n de correo electrÃ³nico.</p>
        <div class="success-box">
            <strong>âœ… Verifica tu cuenta</strong>
            <p style="margin-top: 8px; margin-bottom: 0;">Haz clic en el botÃ³n de abajo para verificar tu email y activar tu cuenta.</p>
        </div>
        <div style="text-align: center;">
            <a href="${verificationUrl}" class="button">Verificar mi correo</a>
        </div>
        <p style="font-size: 13px; color: #64748b; text-align: center;">O copia y pega este enlace en tu navegador:</p>
        <p style="font-size: 13px; color: #4f46e5; text-align: center; word-break: break-all;">${verificationUrl}</p>
        <div class="warning-box">
            <strong>âš ï¸ Importante:</strong> Este enlace expirarÃ¡ en <strong>24 horas</strong>. Si no verificas tu email dentro de ese tiempo, deberÃ¡s solicitar un nuevo enlace.
        </div>
        <p>Si no creaste esta cuenta, puedes ignorar este mensaje.</p>
    `;
    return getBaseTemplate(content, 'Verifica tu correo - Sistema de Gestion');
}

/**
 * Template: RecuperaciÃ³n de contraseÃ±a
 */
function getResetPasswordTemplate(usuario, resetUrl) {
    const content = `
        <h1>RecuperaciÃ³n de ContraseÃ±a</h1>
        <p>Hola <strong>${usuario.nombre}</strong>,</p>
        <p>Hemos recibido una solicitud para restablecer la contraseÃ±a de tu cuenta en Sistema de Gestion.</p>
        <div class="warning-box">
            <strong>ðŸ” Seguridad:</strong> Si no solicitaste este cambio, ignora este mensaje y tu contraseÃ±a permanecerÃ¡ segura.
        </div>
        <div style="text-align: center;">
            <a href="${resetUrl}" class="button">Restablecer ContraseÃ±a</a>
        </div>
        <p style="font-size: 13px; color: #64748b; text-align: center;">O copia y pega este enlace en tu navegador:</p>
        <p style="font-size: 13px; color: #4f46e5; text-align: center; word-break: break-all;">${resetUrl}</p>
        <div class="warning-box">
            <strong>â° Importante:</strong> Este enlace expirarÃ¡ en <strong>1 hora</strong>. Si no usas este enlace dentro de ese tiempo, deberÃ¡s solicitar uno nuevo.
        </div>
        <p>Por seguridad, todas tus sesiones activas serÃ¡n cerradas despuÃ©s de restablecer la contraseÃ±a.</p>
    `;
    return getBaseTemplate(content, 'RecuperaciÃ³n de contraseÃ±a - Sistema de Gestion');
}

/**
 * Template: Cambio de email
 */
function getChangeEmailTemplate(usuario, verificationUrl, oldEmail, newEmail) {
    const content = `
        <h1>Cambio de Correo ElectrÃ³nico</h1>
        <p>Hola <strong>${usuario.nombre}</strong>,</p>
        <p>Has solicitado cambiar tu correo electrÃ³nico en Sistema de Gestion.</p>
        <div class="warning-box">
            <strong>ðŸ“§ Detalles del cambio:</strong><br>
            Correo anterior: <strong>${oldEmail}</strong><br>
            Nuevo correo: <strong>${newEmail}</strong>
        </div>
        <p>Para completar el cambio, necesitas verificar tu nuevo correo electrÃ³nico.</p>
        <div style="text-align: center;">
            <a href="${verificationUrl}" class="button">Verificar nuevo correo</a>
        </div>
        <p style="font-size: 13px; color: #64748b; text-align: center;">O copia y pega este enlace en tu navegador:</p>
        <p style="font-size: 13px; color: #4f46e5; text-align: center; word-break: break-all;">${verificationUrl}</p>
        <div class="warning-box">
            <strong>âš ï¸ Importante:</strong> Este enlace expirarÃ¡ en <strong>24 horas</strong>. Tu cuenta quedarÃ¡ en estado de verificaciÃ³n hasta que confirmes el nuevo email.
        </div>
        <p>Si no solicitaste este cambio, contacta al soporte inmediatamente.</p>
    `;
    return getBaseTemplate(content, 'Cambio de correo - Sistema de Gestion');
}

/**
 * Template: NotificaciÃ³n de seguridad
 */
function getSecurityAlertTemplate(usuario, details) {
    const content = `
        <h1>ðŸ”’ Alerta de Seguridad</h1>
        <p>Hola <strong>${usuario.nombre}</strong>,</p>
        <p>Se ha detectado actividad inusual en tu cuenta de Sistema de Gestion.</p>
        <div class="warning-box">
            <strong>ðŸ“‹ Detalles del evento:</strong><br>
            Fecha y hora: <strong>${new Date().toLocaleString('es-CO')}</strong><br>
            DirecciÃ³n IP: <strong>${details.ip || 'No disponible'}</strong><br>
            Dispositivo: <strong>${details.userAgent || 'No disponible'}</strong><br>
            UbicaciÃ³n: <strong>${details.location || 'No disponible'}</strong>
        </div>
        <p><strong>Recomendaciones:</strong></p>
        <ul style="color: #334155; padding-left: 20px;">
            <li>Si reconoces esta actividad, ignora este mensaje.</li>
            <li>Si NO reconoces esta actividad, cambia tu contraseÃ±a inmediatamente.</li>
            <li>Revisa tus sesiones activas en la secciÃ³n "Mi Perfil".</li>
            <li>Si tienes 2FA activado, verifica que no haya sido desactivado.</li>
        </ul>
        <div style="text-align: center;">
            <a href="${config.baseUrl}/pages/perfil.html" class="button button-secondary">Ir a Mi Perfil</a>
        </div>
    `;
    return getBaseTemplate(content, 'Alerta de seguridad - Sistema de Gestion');
}

/**
 * Template: NotificaciÃ³n de nueva sesiÃ³n
 */
function getNewSessionTemplate(usuario, session) {
    const content = `
        <h1>ðŸ–¥ï¸ Nueva SesiÃ³n Iniciada</h1>
        <p>Hola <strong>${usuario.nombre}</strong>,</p>
        <p>Se ha iniciado una nueva sesiÃ³n en tu cuenta de Sistema de Gestion.</p>
        <div class="success-box">
            <strong>ðŸ“‹ Detalles de la sesiÃ³n:</strong><br>
            Fecha y hora: <strong>${new Date().toLocaleString('es-CO')}</strong><br>
            DirecciÃ³n IP: <strong>${session.ip || 'No disponible'}</strong><br>
            Dispositivo: <strong>${session.userAgent || 'No disponible'}</strong>
        </div>
        <p><strong>Â¿Eres tÃº?</strong></p>
        <ul style="color: #334155; padding-left: 20px;">
            <li>âœ… Si eres tÃº, no necesitas hacer nada.</li>
            <li>âŒ Si NO eres tÃº, <strong>cambia tu contraseÃ±a inmediatamente</strong>.</li>
        </ul>
        <div style="text-align: center;">
            <a href="${config.baseUrl}/pages/perfil.html" class="button button-secondary">Gestionar Sesiones</a>
        </div>
    `;
    return getBaseTemplate(content, 'Nueva sesiÃ³n - Sistema de Gestion');
}

/**
 * Template: CÃ³digo 2FA
 */
function getTwoFactorTemplate(usuario, code) {
    const content = `
        <h1>ðŸ” CÃ³digo de VerificaciÃ³n 2FA</h1>
        <p>Hola <strong>${usuario.nombre}</strong>,</p>
        <p>Has solicitado un cÃ³digo de verificaciÃ³n para autenticaciÃ³n de dos factores.</p>
        <div class="code-box">
            ${code}
        </div>
        <p style="font-size: 13px; color: #64748b; text-align: center;">Este cÃ³digo es vÃ¡lido por <strong>5 minutos</strong>.</p>
        <div class="warning-box">
            <strong>âš ï¸ Importante:</strong> Si no solicitaste este cÃ³digo, alguien podrÃ­a estar intentando acceder a tu cuenta. Cambia tu contraseÃ±a inmediatamente.
        </div>
    `;
    return getBaseTemplate(content, 'CÃ³digo 2FA - Sistema de Gestion');
}

// ============================================
// FUNCIÃ“N PRINCIPAL DE ENVÃO
// ============================================

/**
 * Enviar email con manejo de errores y reintentos
 */
async function sendEmail({ to, subject, html, text = null, attachments = [] }) {
    try {
        const transport = initTransporter();
        if (!transport) {
            console.warn('âš ï¸  Email no enviado: transporte no configurado');
            return { success: false, error: 'Transporte no configurado' };
        }

        // Validar destinatario
        if (!to) {
            console.error('âŒ Error enviando email: destinatario no especificado');
            return { success: false, error: 'Destinatario no especificado' };
        }

        // Si no hay texto plano, generar uno bÃ¡sico desde HTML
        if (!text && html) {
            text = html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        }

        const mailOptions = {
            from: config.email.from || 'noreply@Gestor-de-Trabajadores.com',
            to,
            subject,
            html,
            text,
            attachments,
            headers: {
                'X-Mailer': 'Sistema de Gestion',
                'X-Priority': '3',
                'List-Unsubscribe': `<${config.baseUrl}/unsubscribe>`
            }
        };

        // Intentar enviar con reintentos
        let lastError = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                const info = await transport.sendMail(mailOptions);
                console.log(`âœ… Email enviado a ${to} (intento ${attempt})`);
                return {
                    success: true,
                    messageId: info.messageId,
                    response: info.response
                };
            } catch (error) {
                lastError = error;
                console.warn(`âš ï¸  Intento ${attempt} fallido para ${to}:`, error.message);
                if (attempt < 3) {
                    await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
                }
            }
        }

        console.error(`âŒ Error enviando email a ${to} despuÃ©s de 3 intentos:`, lastError.message);
        return {
            success: false,
            error: lastError.message
        };

    } catch (error) {
        console.error('âŒ Error enviando email:', error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// FUNCIONES ESPECIALIZADAS
// ============================================

/**
 * Enviar verificaciÃ³n de email
 */
async function sendVerificationEmail(usuario, token) {
    const verificationUrl = `${config.baseUrl}/verify-email?token=${token}`;
    const html = getVerificationTemplate(usuario, verificationUrl);
    return sendEmail({
        to: usuario.email,
        subject: 'Verifica tu correo electrÃ³nico - Sistema de Gestion',
        html
    });
}

/**
 * Enviar recuperaciÃ³n de contraseÃ±a
 */
async function sendResetPasswordEmail(usuario, token) {
    const resetUrl = `${config.baseUrl}/reset-password?token=${token}`;
    const html = getResetPasswordTemplate(usuario, resetUrl);
    return sendEmail({
        to: usuario.email,
        subject: 'RecuperaciÃ³n de contraseÃ±a - Sistema de Gestion',
        html
    });
}

/**
 * Enviar notificaciÃ³n de cambio de email
 */
async function sendChangeEmailNotification(usuario, oldEmail, newEmail, token) {
    const verificationUrl = `${config.baseUrl}/verify-email?token=${token}`;
    const html = getChangeEmailTemplate(usuario, verificationUrl, oldEmail, newEmail);
    return sendEmail({
        to: newEmail,
        subject: 'Cambio de correo electrÃ³nico - Sistema de Gestion',
        html
    });
}

/**
 * Enviar alerta de seguridad
 */
async function sendSecurityAlert(usuario, details) {
    const html = getSecurityAlertTemplate(usuario, details);
    return sendEmail({
        to: usuario.email,
        subject: 'ðŸ”’ Alerta de seguridad - Sistema de Gestion',
        html
    });
}

/**
 * Enviar notificaciÃ³n de nueva sesiÃ³n
 */
async function sendNewSessionNotification(usuario, session) {
    const html = getNewSessionTemplate(usuario, session);
    return sendEmail({
        to: usuario.email,
        subject: 'ðŸ–¥ï¸ Nueva sesiÃ³n iniciada - Sistema de Gestion',
        html
    });
}

/**
 * Enviar cÃ³digo 2FA
 */
async function sendTwoFactorCode(usuario, code) {
    const html = getTwoFactorTemplate(usuario, code);
    return sendEmail({
        to: usuario.email,
        subject: 'ðŸ” CÃ³digo de verificaciÃ³n 2FA - Sistema de Gestion',
        html
    });
}

/**
 * Enviar reporte por email
 */
async function sendReport(to, subject, content, attachments = []) {
    const html = getBaseTemplate(content, subject);
    return sendEmail({
        to,
        subject,
        html,
        attachments
    });
}

// ============================================
// EXPORTAR
// ============================================

module.exports = {
    sendEmail,
    sendVerificationEmail,
    sendResetPasswordEmail,
    sendChangeEmailNotification,
    sendSecurityAlert,
    sendNewSessionNotification,
    sendTwoFactorCode,
    sendReport,
    initTransporter
};
