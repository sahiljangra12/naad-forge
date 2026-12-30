try { var t = localStorage.getItem('nf-theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { /* storage blocked: dark is the default */ }
