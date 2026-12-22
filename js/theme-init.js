        // Natychmiastowe ustawienie zapisanego motywu przed renderem DOM (Zero Flash)
        (function() {
            var valid = ['haaland-dark', 'haaland-light', 'mercurial-dark', 'mercurial-light', 'classic'];
            var raw = 'haaland-dark';
            try {
                raw = localStorage.getItem('siatka_app_theme') || 'haaland-dark';
            } catch (e) {}
            var t = valid.indexOf(raw) !== -1 ? raw : 'haaland-dark';
            document.documentElement.setAttribute('data-theme', t);
            if (t === 'haaland-light' || t === 'mercurial-light') {
                document.documentElement.classList.remove('dark');
                document.documentElement.classList.add('light');
            } else {
                document.documentElement.classList.add('dark');
                document.documentElement.classList.remove('light');
            }
        })();

        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    colors: {
                        slate: {
                            950: '#070a12',
                            900: '#0c1220',
                            850: '#11192c',
                            800: '#1a243a'
                        }
                    },
                    fontFamily: {
                        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
                    }
                }
            }
        }
