/* Movimento 024 — LP "Quero servir" (sem dependências) */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  document.documentElement.classList.add("js");

  /* ---------- nav: fica sólida ao rolar, some ao descer ---------- */
  const nav = $(".nav");
  let lastY = scrollY;
  const onNav = () => {
    const y = scrollY;
    nav.classList.toggle("solid", y > 40);
    nav.classList.toggle("up", y > innerHeight * 0.9 && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove("up");
    lastY = y;
  };
  addEventListener("scroll", onNav, { passive: true });
  onNav();

  /* ---------- reveal ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -10% 0px" });
  $$(".reveal").forEach((el) => io.observe(el));

  /* ---------- manifesto: palavras acendem com o scroll ---------- */
  const man = $("#manifesto");
  if (man) {
    const raw = man.textContent.trim();
    man.textContent = "";
    raw.split(/(\*[^*]+\*)/).filter(Boolean).forEach((chunk) => {
      const hl = chunk.startsWith("*");
      chunk.replace(/\*/g, "").trim().split(/\s+/).forEach((w) => {
        const s = document.createElement("span");
        s.className = "w" + (hl ? " hl" : "");
        s.textContent = w;
        man.append(s, " ");
      });
    });
    const words = $$(".w", man);
    const section = man.closest(".manifesto");
    const onMan = () => {
      if (reduce) return;
      const r = section.getBoundingClientRect();
      const total = r.height - innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / (total * 0.85)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    };
    addEventListener("scroll", onMan, { passive: true });
    addEventListener("resize", onMan);
    onMan();
  }

  /* ---------- quem somos: pilha de vídeos ---------- */
  const stack = $(".stack");
  if (stack) {
    const cards = $$(".card", stack);
    let order = cards.map((_, i) => i);
    let visible = false;
    const render = () => {
      order.forEach((ci, pos) => {
        const c = cards[ci];
        c.dataset.pos = Math.min(pos, 3);
        const v = $("video", c);
        if (pos === 0 && visible && !reduce) { v.preload = "auto"; v.play().catch(() => {}); }
        else v.pause();
      });
    };
    const next = () => { order.push(order.shift()); render(); };
    stack.addEventListener("click", next);
    stack.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); } });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; render(); }, { threshold: 0.25 }).observe(stack);
    render();
    if (!reduce) setInterval(() => { if (visible && !document.hidden) next(); }, 6000);
  }

  /* ---------- frentes: no celular acende a linha no centro da tela ---------- */
  const fio = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle("act", e.isIntersecting));
  }, { rootMargin: "-45% 0px -45% 0px" });
  if (matchMedia("(hover: none)").matches) $$(".blist li").forEach((li) => fio.observe(li));

  /* ---------- momentos: setas ---------- */
  const track = $(".htrack");
  $$(".hbtn").forEach((b) => b.addEventListener("click", () => {
    const card = $(".hcard", track);
    track.scrollBy({ left: (card.offsetWidth + 18) * Number(b.dataset.dir), behavior: reduce ? "auto" : "smooth" });
  }));

  /* ---------- formulário "Quero servir" ---------- */
  const form = $("#form");
  const success = $("#success");
  const err = $(".form-error", form);
  form.origem.value = params.get("src") || params.get("utm_source") || "direto";

  // máscara de WhatsApp: (00) 00000-0000
  form.whatsapp.addEventListener("input", (e) => {
    const d = e.target.value.replace(/\D/g, "").slice(0, 11);
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) out = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    e.target.value = out;
  });

  const validate = () => {
    const problems = [];
    $$("input[required]:not([type=checkbox])", form).forEach((i) => {
      let ok = i.value.trim().length > 0;
      if (i.name === "whatsapp") ok = i.value.replace(/\D/g, "").length >= 10;
      if (i.name === "idade") ok = Number(i.value) >= 10 && Number(i.value) <= 99;
      if (i.name === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim());
      i.classList.toggle("bad", !ok);
      if (!ok) problems.push(i);
    });
    const em = form.email;
    const emOk = !em.value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value.trim());
    em.classList.toggle("bad", !emOk);
    if (!emOk) problems.push(em);
    const areas = $(".areas", form);
    const hasArea = $$("input[name=areas]:checked", form).length > 0;
    areas.classList.toggle("bad", !hasArea);
    if (!hasArea) problems.push($("input[name=areas]", form));
    const consent = $(".consent", form);
    consent.classList.toggle("bad", !form.consentimento.checked);
    if (!form.consentimento.checked) problems.push(form.consentimento);
    return problems;
  };

  let tried = false; // só revalida ao digitar depois da 1ª tentativa de envio
  form.addEventListener("input", () => { if (tried) validate(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    tried = true;
    err.hidden = true;
    const problems = validate();
    if (problems.length) {
      err.textContent = "Confira os campos marcados em vermelho.";
      err.hidden = false;
      problems[0].focus();
      return;
    }
    if (form.site.value) return; // robô

    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    btn.firstChild.textContent = "Enviando… ";

    const fd = new FormData(form);
    const dados = {
      nome:         fd.get("nome"),
      email:        fd.get("email"),
      telefone:     fd.get("whatsapp"), // campo visual "WhatsApp" → chave "telefone" na API
      igreja:       fd.get("igreja"),
      idade:        fd.get("idade"),
      cidade:       fd.get("cidade"),
      vocacao:      fd.get("vocacao"),
      areas:        fd.getAll("areas"),
      consentimento: fd.get("consentimento") === "Sim",
      origem:       fd.get("origem"),
    };

    try {
      const r = await fetch("/api/inscricoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      const json = await r.json();
      if (!r.ok) {
        const msg = r.status === 409
          ? "Este e-mail já está inscrito. Deixe em branco ou use outro."
          : json.error || "Não conseguimos enviar agora. Tente de novo.";
        err.textContent = msg;
        err.hidden = false;
        btn.disabled = false;
        btn.firstChild.textContent = "Quero servir ";
        return;
      }
      form.hidden = true;
      success.hidden = false;
      success.focus();
      success.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    } catch (x) {
      err.textContent = "Não conseguimos enviar agora. Verifique sua internet e tente de novo.";
      err.hidden = false;
      btn.disabled = false;
      btn.firstChild.textContent = "Quero servir ";
    }
  });

  /* ---------- modo telão: ?telao=1 mostra QR code ---------- */
  if (params.get("telao") === "1") {
    document.body.classList.add("telao");
    const card = $(".qr-card");
    card.hidden = false;
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    s.onload = () => {
      const url = `${location.origin}${location.pathname}?src=qr`;
      new window.QRCode($("#qr"), { text: url, width: 512, height: 512, colorDark: "#0C0C0C", colorLight: "#F3EEE2", correctLevel: window.QRCode.CorrectLevel.M });
    };
    document.head.append(s);
  }
})();
