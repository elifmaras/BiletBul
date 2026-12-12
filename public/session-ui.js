document.addEventListener('DOMContentLoaded', async () => {
    if (document.getElementById('biletbul-session-nav')) return;

    try {
        const res = await fetch('/api/oturum-bilgisi');
        const data = await res.json();

        if (!data.loggedIn || !data.user) {
            return;
        }

        const user = data.user;

        // 1) SAĞ ÜST HEADER ALANINI BUL VEYA YOKSA OTOMATİK OLUŞTUR
        const headerEl = document.querySelector('header');
        let headerLinks = document.querySelector('.header-links') || document.querySelector('header nav');

        if (!headerLinks && headerEl) {
            headerEl.style.display = 'flex';
            headerEl.style.justifyContent = 'space-between';
            headerEl.style.alignItems = 'center';

            headerLinks = document.createElement('div');
            headerLinks.className = 'header-links';
            headerLinks.style.cssText = 'display: flex; align-items: center; gap: 20px;';
            headerEl.appendChild(headerLinks);
        }

        if (headerLinks) {
            headerLinks.querySelectorAll('a[href="login.html"]').forEach(link => {
                link.style.display = 'none';
            });

            let panelLinkHtml = '';
            if (user.rol === 'FIRMA_SAHIBI') {
                panelLinkHtml = `<a href="firma-panel.html" style="color: #FFB6C1; font-weight: 600; text-decoration: none;">Firma Paneli</a>`;
            } else if (user.rol === 'SISTEM_YONETICISI') {
                panelLinkHtml = `<a href="admin-panel.html" style="color: #FFB6C1; font-weight: 600; text-decoration: none;">Admin Paneli</a>`;
            }

            const sessionContainer = document.createElement('div');
            sessionContainer.id = 'biletbul-session-nav';
            sessionContainer.style.cssText = 'display: inline-flex; align-items: center; gap: 14px; flex-wrap: wrap;';

            sessionContainer.innerHTML = `
                ${panelLinkHtml}
                <span style="
                    background: rgba(255, 182, 193, 0.14);
                    border: 1px solid rgba(255, 182, 193, 0.45);
                    color: #FFB6C1;
                    padding: 7px 14px;
                    border-radius: 999px;
                    font-size: 13.5px;
                    font-weight: 600;
                    letter-spacing: 0.3px;
                ">
                    Hoş geldin, ${user.ad} ${user.soy_ad}
                </span>
                <button type="button" id="biletbulLogoutBtn" style="
                    background: transparent;
                    border: 1px solid #ff6b6b;
                    color: #ff6b6b;
                    padding: 7px 14px;
                    border-radius: 8px;
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.25s ease;
                ">
                    Çıkış Yap
                </button>
            `;

            headerLinks.appendChild(sessionContainer);

            const logoutBtn = document.getElementById('biletbulLogoutBtn');
            logoutBtn.addEventListener('mouseenter', () => {
                logoutBtn.style.background = '#ff6b6b';
                logoutBtn.style.color = '#000';
            });
            logoutBtn.addEventListener('mouseleave', () => {
                logoutBtn.style.background = 'transparent';
                logoutBtn.style.color = '#ff6b6b';
            });
            logoutBtn.addEventListener('click', async () => {
                await fetch('/api/logout', { method: 'POST' });
                window.location.href = 'index.html';
            });
        }

        // 2) ÖDEME EKRANINDA YOLCU BİLGİLERİNİ OTOMATİK DOLDUR
        if (user.rol === 'YOLCU') {
            const tcInput = document.getElementById('tcNo');
            const adInput = document.getElementById('ad');
            const soyadInput = document.getElementById('soyad');

            if (tcInput && adInput && soyadInput) {
                tcInput.value = user.tc_no || '';
                adInput.value = user.ad || '';
                soyadInput.value = user.soy_ad || '';

                [tcInput, adInput, soyadInput].forEach(el => {
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                });

                if (!document.getElementById('autoFillNotice')) {
                    const notice = document.createElement('div');
                    notice.id = 'autoFillNotice';
                    notice.style.cssText = `
                        background: rgba(46, 204, 113, 0.12);
                        border: 1px solid rgba(46, 204, 113, 0.45);
                        color: #2ecc71;
                        padding: 10px 14px;
                        border-radius: 10px;
                        font-size: 13px;
                        margin-bottom: 16px;
                        line-height: 1.4;
                    `;
                    notice.innerHTML = `✔ <b>${user.ad} ${user.soy_ad}</b> olarak giriş yaptığınız için yolcu bilgileriniz otomatik dolduruldu. Devam etmek için üye şifrenizi ve kart bilgilerinizi giriniz.`;

                    const parentGroup = tcInput.closest('.input-group') || tcInput.parentElement;
                    if (parentGroup && parentGroup.parentElement) {
                        parentGroup.parentElement.insertBefore(notice, parentGroup);
                    }
                }
            }
        }
    } catch (err) {
        console.error('Oturum bilgisi yüklenemedi:', err);
    }
});