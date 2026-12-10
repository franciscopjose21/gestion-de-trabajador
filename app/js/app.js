    <script src="/js/app.js"></script>
    <script src="/pages/js/cuenta.js"></script>
<script>
document.addEventListener('DOMContentLoaded', function() {

    // Logout: limpiar sesión y redirigir al login
    function ejecutarLogout() {
        localStorage.removeItem('Gestor-de-Trabajadores_v16_session');
        localStorage.removeItem('Gestor-de-Trabajadores_v16_token');
        localStorage.removeItem('Gestor-de-Trabajadores_v16_lastPage');
        window.location.replace('/');
    }

    function confirmarLogout() {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: '¿Cerrar sesión?',
                text: 'Se cerrará tu sesión actual',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#ef4444',
                cancelButtonColor: '#6b7280',
                confirmButtonText: 'Sí, cerrar sesión',
                cancelButtonText: 'Cancelar'
            }).then(function(result) {
                if (result.isConfirmed) {


                    ejecutarLogout();
                }
            });
        } else {


            ejecutarLogout();
        }
    }


    var btn = document.getElementById('logoutBtn');
    if (btn) {




        btn.setAttribute('data-logout-configured', 'true');
        btn.onclick = function(e) {
            e.preventDefault();
            e.stopPropagation();


            confirmarLogout();
        };
    }
});
</script></body></html>
