// Garante que o script rode após o HTML carregar
document.addEventListener('DOMContentLoaded', async () => {
    // Verifica se o usuário já possui uma sessão válida
    const usuarioJaLogado = await window.validarSessao?.();

    if (usuarioJaLogado) {
        // Se o usuário ainda precisa trocar a senha, direciona para a página obrigatória
        if (usuarioJaLogado.exigeTrocaSenha) {
            window.location.replace('/html/troca-obrigatoria-senha.html');
        } else {
            window.location.replace('/index.html');
        }

        return;
    }

    // Busca os elementos do HTML
    const loginForm = document.getElementById('login-form');
    const userInput = document.getElementById('user');
    const passwordInput = document.getElementById('password');
    const togglePasswordIcon = document.querySelector('.icon-right');

    // Verifica se os elementos necessários existem
    if (!loginForm || !userInput || !passwordInput) {
        console.error('Não foi possível encontrar os elementos do formulário de login.');
        return;
    }

    // Lógica para mostrar ou ocultar a senha
    if (togglePasswordIcon) {
        togglePasswordIcon.addEventListener('click', () => {
            const senhaOculta = passwordInput.getAttribute('type') === 'password';

            if (senhaOculta) {
                passwordInput.setAttribute('type', 'text');
                togglePasswordIcon.style.opacity = '1';
            } else {
                passwordInput.setAttribute('type', 'password');
                togglePasswordIcon.style.opacity = '0.5';
            }
        });
    }

    // Envio do formulário e integração com a API
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const usuario = userInput.value.trim();
        const senha = passwordInput.value;

        // Verifica se os campos foram preenchidos
        if (!usuario || !senha) {
            alert('Por favor, preencha todos os campos!');
            return;
        }

        try {
            // Envia os dados para a API Node.js
            const response = await fetch('/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({ usuario, senha }),
            });

            // Converte a resposta recebida
            const data = await response.json();

            // Verifica se o login foi realizado com sucesso
            if (response.ok && data.success) {
                // Remove apenas o horário anterior do contador visual da sessão
                sessionStorage.removeItem('sessionExpirationAt');

                // O servidor define o cookie de sessão HttpOnly.
                // Não armazenamos os dados de autenticação no localStorage.

                // Redireciona para a página indicada pelo servidor
                window.location.replace(data.redirect || '/index.html');
            } else {
                // Exibe a mensagem de erro enviada pelo servidor
                alert(data.message || 'Erro ao realizar login.');

                // Limpa o campo de senha e mantém o foco nele
                passwordInput.value = '';
                passwordInput.focus();
            }
        } catch (error) {
            console.error('Erro de conexão:', error);

            alert(
                'Não foi possível conectar ao servidor. Verifique se o Back-end está rodando.'
            );
        }
    });
});