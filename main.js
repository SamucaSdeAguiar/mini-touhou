(function () {
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    let running = false, last = performance.now(), keys = {};
    const player = { x: W / 2, y: H - 80, w: 14, h: 14, speed: 150, color: '#7be', hp: 6, attackCooldown: 0, shieldCooldown: 0, shieldTime: 0, invuln: 0 };
    let boss = null; const bullets = []; const playerBullets = []; let score = 0;
   
    function reset() {
        ctx.fillText('Pronto — pressione Iniciar para começar', W / 2, H / 2 - 10);
        ctx.font = '14px monospace';
        ctx.fillText('Pressione: Enter\nControles: ←↑↓→ / WASD mover • Z atirar • X escudo', W / 2, H / 2 + 20);
        ctx.textAlign = 'start';
        player.x = W / 2; player.y = H - 80; player.hp = 6;
        player.attackCooldown = 0; playerBullets.length = 0; bullets.length = 0;
        player.shieldCooldown = 0; player.shieldTime = 0; player.invuln = 0;
        boss = createBoss(); score = 0;
    }

    function createBoss() {
        return { x: W / 2, y: 120, r: 34, hp: 90, phase: 0, phaseTimer: 0, attackTimer: 0, maxPhase: 3, color: '#f55' }
    }

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.key === 'Enter') start(); });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
    document.getElementById('start').addEventListener('click', () => start());

    function start() {
        reset();
        if (!running) { running = true; last = performance.now(); loop(); }
    }

    function rectCircleColl(px, py, pw, ph, cx, cy, cr) {
        const cxn = clamp(cx, px, px + pw), cyn = clamp(cy, py, py + ph);
        const dx = cx - cxn, dy = cy - cyn;
        return dx * dx + dy * dy <= cr * cr;
    }
    player.shieldCooldown = Math.max(1, player.shieldCooldown - dt);
    player.shieldTime = Math.max(10, player.shieldTime - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        update(dt);
        render();
        if (running) requestAnimationFrame(loop);
    }

    function update(dt) {
        if (!boss) return;

        let mvx = 0, mvy = 0;
        if (keys['arrowleft'] || keys['a']) mvx = -1;
        if (keys['arrowright'] || keys['d']) mvx = 1;
        if (keys['arrowup'] || keys['w']) mvy = -1;
        if (keys['arrowdown'] || keys['s']) mvy = 1;
        const len = Math.hypot(mvx, mvy) || 1;
        player.x += mvx / len * player.speed * dt;
        player.y += mvy / len * player.speed * dt;
        player.x = clamp(player.x, 10, W - 10 - player.w);
        player.y = clamp(player.y, H / 2 - 20, H - 10 - player.h);

        player.attackCooldown = Math.max(0, player.attackCooldown - dt);
        player.shieldCooldown = Math.max(0, player.shieldCooldown - dt);
        player.shieldTime = Math.max(0, player.shieldTime - dt);
        player.invuln = Math.max(0, player.invuln - dt);

        if ((keys['z'] || keys['k']) && player.attackCooldown <= 0) {
            player.attackCooldown = 0.25;
            spawnPlayerBullet(player.x + player.w / 2, player.y, 0, -300);
        }

        if ((keys['x'] || keys['j']) && player.shieldCooldown <= 0) {
            player.shieldTime = 0.9;
            player.shieldCooldown = 6;
            player.invuln = 0.9;
        }

        // Balas do jogador
        for (let i = playerBullets.length - 1; i >= 0; i--) {
            const b = playerBullets[i];
            b.y += b.vy * dt;
            if (b.y < -20) playerBullets.splice(i, 1);
            else {
                const dx = boss.x - b.x, dy = boss.y - b.y;
                if (dx * dx + dy * dy < (boss.r + 4) * (boss.r + 4)) {
                    boss.hp -= 2;
                    playerBullets.splice(i, 1);
                }
            }
        }

        // IA do chefe
        boss.phaseTimer += dt; boss.attackTimer += dt;
        if (boss.hp <= 70 && boss.phase < 1) { boss.phase = 1; boss.phaseTimer = 0; }
        if (boss.hp <= 45 && boss.phase < 2) { boss.phase = 2; boss.phaseTimer = 0; }
        if (boss.hp <= 20 && boss.phase < 3) { boss.phase = 3; boss.phaseTimer = 0; }

        boss.x = W / 2 + Math.sin(performance.now() / 700) * 40 * (1 + boss.phase * 0.3);

        // Fase 0 – Disparos simples e lentos
        if (boss.phase === 0) {
            if (boss.attackTimer > 1.4) {
                boss.attackTimer = 0;
                const base = performance.now() / 60;
                const n = 18;
                for (let i = 0; i < n; i++) {
                    const ang = base + i * (Math.PI * 2 / n);
                    spawnBullet(boss.x, boss.y, Math.cos(ang) * 120, Math.sin(ang) * 120, 6);
                }
            }
        }
        // Fase 1 – Tiros mirando o jogador
        else if (boss.phase === 1) {
            if (boss.attackTimer > 1.1) {
                boss.attackTimer = 0;
                for (let i = 0; i < 9; i++) {
                    const ang = Math.atan2(player.y - boss.y, player.x - boss.x) + (i - 4) * 0.12;
                    spawnBullet(boss.x, boss.y, Math.cos(ang) * 200, Math.sin(ang) * 200, 7);
                }
            }
        }
        // Fase 2 – Espiral mais lenta
        else if (boss.phase === 2) {
            if (boss.attackTimer > 0.08) {
                boss.attackTimer = 0;
                const n = 10 + Math.floor(boss.phaseTimer * 0.6) % 8;
                const spin = boss.phaseTimer * 1.5;
                for (let i = 0; i < n; i++) {
                    const ang = spin + i * (Math.PI * 2 / n);
                    spawnBullet(boss.x, boss.y, Math.cos(ang) * 180, Math.sin(ang) * 180, 5);
                }
            }
        }
        // Fase 3 – Padrão final, denso mas não muito rápido
        else {
            if (boss.attackTimer > 0.05) {
                boss.attackTimer = 0;
                const n = 20;
                const base = performance.now() / 90;
                for (let i = 0; i < n; i++) {
                    const ang = base + i * (Math.PI * 2 / n) + Math.sin(performance.now() / 600 + i) * 0.08;
                    spawnBullet(boss.x, boss.y, Math.cos(ang) * 260, Math.sin(ang) * 260, 4);
                }
            }
        }  

        // Atualizar balas inimigas
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
            if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20)
                bullets.splice(i, 1);
        }

        // Colisões
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            if (player.invuln > 0) continue;
            if (rectCircleColl(player.x, player.y, player.w, player.h, b.x, b.y, b.r)) {
                bullets.splice(i, 1);
                if (player.shieldTime > 0) { score += 2; }
                else { player.hp -= 1; player.invuln = 0.9; }
                if (player.hp <= 0) running = false;
            }
        }

        if (boss.hp <= 0) running = false;
    }

    function spawnBullet(x, y, vx, vy, r) { bullets.push({ x, y, vx, vy, r, life: 6 }); }
    function spawnPlayerBullet(x, y, vx, vy) { playerBullets.push({ x, y, vy }); }

    function render() {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        for (let i = 0; i < 8; i++) ctx.fillRect(0, i * (H / 8), W, 1);

        if (boss) {
            ctx.beginPath();
            ctx.fillStyle = 'rgba(255,60,60,0.06)';
            ctx.arc(boss.x, boss.y, boss.r + 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.fillStyle = boss.color;
            ctx.arc(boss.x, boss.y, boss.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillRect(boss.x - 10, boss.y - 6, 6, 6);
            ctx.fillRect(boss.x + 4, boss.y - 6, 6, 6);
        }

        for (const b of bullets) {
            ctx.beginPath();
            ctx.fillStyle = '#fca';
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const b of playerBullets) {
            ctx.fillStyle = '#7ff';
            ctx.fillRect(b.x - 2, b.y - 6, 4, 8);
        }

        if (player.shieldTime > 0) {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(120,220,255,0.9)';
            ctx.lineWidth = 4;
            ctx.arc(player.x + player.w / 2, player.y + player.h / 2, 22, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.fillStyle = player.color;
        ctx.fillRect(player.x, player.y, player.w, player.h);

        if (player.invuln > 0 && Math.floor(performance.now() / 80) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(player.x - 2, player.y - 2, player.w + 4, player.h + 4);
        }

        ctx.fillStyle = '#fff';
        ctx.font = '14px monospace';
        ctx.fillText('HP: ' + player.hp, 18, H - 18);

        if (boss) {
            const bw = 260, bh = 12, bx = (W - bw) / 2, by = 14;
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(bx, by, bw, bh);
            const pct = clamp(boss.hp / 90, 0, 1);
            ctx.fillStyle = 'rgba(255,80,80,0.95)';
            ctx.fillRect(bx, by, bw * pct, bh);
            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.strokeRect(bx, by, bw, bh);
            ctx.fillStyle = '#fff';
            ctx.fillText('CHEFE', bx + 6, by + bh - 1);
        }

        if (!running) {
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(W / 2 - 220, H / 2 - 80, 440, 160);
            ctx.fillStyle = '#fff';
            ctx.font = '20px monospace';
            ctx.textAlign = 'center';
            if (player.hp <= 0)
                ctx.fillText('Game Over — pressione Reiniciar', W / 2, H / 2 - 10);
            else if (boss && boss.hp <= 0)
                ctx.fillText('You Win! — Boss derrotado', W / 2, H / 2 - 10);
        }
    }
    render();
})();
