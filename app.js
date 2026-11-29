/* ACTIVA · aplicación web offline. Persistencia local por usuario; no es autenticación de servidor. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const escapeHTML = (text) => String(text).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const nice = {
    casa: "En casa", gimnasio: "Gimnasio", airelibre: "Aire libre",
    ninguno: "Ninguno", basico: "Básico", completo: "Completo",
    fuerza: "Fuerza", estres: "Reducir estrés", activo: "Mantenerme activo",
    baja: "Baja", moderada: "Moderada", alta: "Alta"
  };
  const STORAGE_KEY = "activa_demo_v1";
  const ACCOUNTS_KEY = "activa_accounts_v2";
  const SESSION_KEY = "activa_session_v2";
  // La cuenta invitada de la versión anterior ya no es válida.
  try {
    const records = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
    if(records["demo@activa.local"]?.hash === "demo") {
      delete records["demo@activa.local"];
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(records));
    }
    if(localStorage.getItem(SESSION_KEY) === "demo@activa.local") localStorage.removeItem(SESSION_KEY);
  } catch { /* almacenamiento opcional */ }
  const PASSWORD_ALLOWED = /^[A-Za-z0-9!@#$%*._-]+$/;
  function passwordError(value){
    if(value.length < 8 || value.length > 32) return "La contraseña debe tener entre 8 y 32 caracteres.";
    if(!PASSWORD_ALLOWED.test(value)) return "Carácter no permitido: usa solo letras sin acentos, números y ! @ # $ % * . _ -; sin espacios.";
    if(!/[A-Z]/.test(value)) return "Agrega al menos una letra mayúscula.";
    if(!/[a-z]/.test(value)) return "Agrega al menos una letra minúscula.";
    if(!/[0-9]/.test(value)) return "Agrega al menos un número.";
    if(!/[!@#$%*._-]/.test(value)) return "Agrega al menos un símbolo: ! @ # $ % * . _ -";
    return "";
  }
  let user = null;
  try {
    const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
    const email = localStorage.getItem(SESSION_KEY);
    if(email && accounts[email]) user = { email, name: accounts[email].name };
  } catch { /* Permitir que funcione sin almacenamiento. */ }
  const userKey = () => user ? `activa_user_${user.email}` : STORAGE_KEY;
  const authRead = () => {try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}"); }catch{return {};}};
  const authSave = (accounts) => localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  async function hashPassword(password, salt){
    if(!window.crypto?.subtle){
      // Fallback de compatibilidad para abrir el archivo directamente (no apto para autenticación real).
      let v=2166136261;for(const c of (salt+":"+password)){v^=c.charCodeAt(0);v=Math.imul(v,16777619)}
      return "local-"+(v>>>0).toString(16);
    }
    const bytes = new TextEncoder().encode(salt + ":" + password);
    const hashed = await crypto.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(hashed), x=>x.toString(16).padStart(2,"0")).join("");
  }
  const defaults = {time: 30, place: "casa", equipment: "ninguno", goal: "fuerza", intensity: "moderada"};
  const equipmentRank = {ninguno: 0, basico: 1, completo: 2};
  const intensityRank = {baja: 0, moderada: 1, alta: 2};
  const exercise = (name, quantity, help, timer = 30) => ({name, quantity, help, timer});

  const routines = [
    {
      id:"fuerza-casa", title:"Rutina de fuerza", duration:25, place:["casa","gimnasio"], equipment:0,
      goal:"fuerza", intensity:"moderada", muscles:"Pecho, brazos y core", symbol:"dumbbell",
      benefit:"Fuerza", exercises:[
        exercise("Lagartijas", "3 series × 12 repeticiones", "Mantén la espalda alineada y baja con control."),
        exercise("Fondos en silla", "3 series × 10 repeticiones", "Usa una silla firme y evita mover los hombros bruscamente."),
        exercise("Plancha", "3 series × 30 segundos", "Mantén el abdomen firme y respira con normalidad.",30),
        exercise("Crunch abdominal", "3 series × 15 repeticiones", "Sube suavemente sin jalar el cuello.")
      ]
    },
    {
      id:"fuerza-express",title:"Fuerza exprés",duration:15,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"fuerza",intensity:"moderada",muscles:"Piernas, pecho y abdomen",symbol:"dumbbell",benefit:"Fuerza rápida",
      exercises:[exercise("Sentadillas","2 series × 12 repeticiones","Mantén los talones apoyados."),exercise("Lagartijas apoyadas","2 series × 10 repeticiones","Puedes apoyar las rodillas."),exercise("Plancha","2 series × 20 segundos","Evita arquear la espalda.",20)]
    },
    {
      id:"fuerza-dinamica",title:"Fuerza dinámica",duration:15,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"fuerza",intensity:"alta",muscles:"Piernas, core y brazos",symbol:"dumbbell",benefit:"Reto rápido",
      exercises:[exercise("Sentadillas rápidas","3 series × 12 repeticiones","Prioriza control antes que velocidad."),exercise("Lagartijas","3 series × 8 repeticiones","Adapta el apoyo a tu nivel."),exercise("Mountain climbers","3 series × 20 segundos","Mantén la cadera estable.",20)]
    },
    {
      id:"resistencia",title:"Circuito de resistencia",duration:35,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"fuerza",intensity:"alta",muscles:"Cuerpo completo",symbol:"dumbbell",benefit:"Resistencia",
      exercises:[exercise("Sentadillas","4 series × 15 repeticiones","Rodillas en línea con los pies."),exercise("Zancadas","3 series × 10 por pierna","Da un paso cómodo y baja lentamente."),exercise("Lagartijas","3 series × 12 repeticiones","Controla el descenso."),exercise("Plancha lateral","3 series × 20 segundos por lado","Mantén hombros y cadera alineados.",20)]
    },
    {
      id:"mancuernas",title:"Fuerza con mancuernas",duration:30,place:["casa","gimnasio"],equipment:1,
      goal:"fuerza",intensity:"moderada",muscles:"Brazos, hombros y piernas",symbol:"dumbbell",benefit:"Fuerza",
      exercises:[exercise("Curl de bíceps","3 series × 12 repeticiones","Sin balancear el cuerpo."),exercise("Press de hombro","3 series × 10 repeticiones","Usa un peso que puedas controlar."),exercise("Sentadilla con peso","3 series × 12 repeticiones","Mantén la espalda neutra.")]
    },
    {
      id:"gimnasio",title:"Circuito de gimnasio",duration:45,place:["gimnasio"],equipment:2,
      goal:"fuerza",intensity:"alta",muscles:"Pecho, espalda y piernas",symbol:"dumbbell",benefit:"Fuerza",
      exercises:[exercise("Prensa de piernas","3 series × 12 repeticiones","Ajusta el asiento y el rango de movimiento."),exercise("Press de pecho","3 series × 10 repeticiones","Controla la carga."),exercise("Remo sentado","3 series × 12 repeticiones","No arquees la espalda."),exercise("Plancha","3 series × 30 segundos","Respira constantemente.",30)]
    },
    {
      id:"movilidad",title:"Movilidad y desestrés",duration:20,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"estres",intensity:"baja",muscles:"Espalda y cuello",symbol:"activity",benefit:"Liberar tensión",
      exercises:[exercise("Movilidad de cuello","2 series × 30 segundos","Realiza movimientos pequeños y suaves.",30),exercise("Círculos de hombros","2 series × 30 segundos","Evita forzar las articulaciones.",30),exercise("Gato-vaca","2 series × 10 repeticiones","Alterna la postura lentamente."),exercise("Respiración tranquila","2 minutos","Respira sin retener el aire.",60)]
    },
    {
      id:"pausa",title:"Pausa para despejarte",duration:15,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"estres",intensity:"baja",muscles:"Cuello, hombros y espalda",symbol:"activity",benefit:"Desestresar",
      exercises:[exercise("Caminar suave","5 minutos","Busca un ritmo cómodo.",60),exercise("Estirar hombros","2 series × 20 segundos","No rebotes.",20),exercise("Respiración relajada","2 minutos","Siéntate o permanece de pie cómodamente.",60)]
    },
    {
      id:"desconexion",title:"Desconexión activa",duration:30,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"estres",intensity:"moderada",muscles:"Todo el cuerpo",symbol:"activity",benefit:"Mente despejada",
      exercises:[exercise("Marcha en el sitio","5 minutos","Mantén un ritmo constante.",60),exercise("Movilidad de hombros","3 series × 12 repeticiones","Movimientos amplios sin dolor."),exercise("Sentadillas suaves","2 series × 10 repeticiones","Baja hasta donde te resulte cómodo."),exercise("Estiramiento final","3 minutos","Relaja gradualmente el cuerpo.",60)]
    },
    {
      id:"cardio",title:"Cardio ligero",duration:25,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"activo",intensity:"moderada",muscles:"Piernas y resistencia",symbol:"lightning",benefit:"Energía rápida",
      exercises:[exercise("Marcha rápida","5 minutos","Acelera de forma gradual.",60),exercise("Pasos laterales","3 series × 40 segundos","Mantén los hombros relajados.",40),exercise("Rodillas arriba suaves","3 series × 30 segundos","A tu ritmo.",30),exercise("Caminar lento","4 minutos","Baja poco a poco la intensidad.",60)]
    },
    {
      id:"cardio-corto",title:"Energía en 15 minutos",duration:15,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"activo",intensity:"moderada",muscles:"Piernas y sistema cardiovascular",symbol:"lightning",benefit:"Energía rápida",
      exercises:[exercise("Marcha rápida","4 minutos","Empieza suave.",60),exercise("Paso lateral","3 series × 30 segundos","Apoya bien los pies.",30),exercise("Talones al glúteo","3 series × 20 segundos","Sin impactar fuerte.",20)]
    },
    {
      id:"cardio-alto",title:"Circuito activo",duration:15,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"activo",intensity:"alta",muscles:"Piernas y core",symbol:"lightning",benefit:"Energía intensa",
      exercises:[exercise("Jumping jacks","3 series × 30 segundos","Cambia por pasos laterales si necesitas menos impacto.",30),exercise("Sentadillas","3 series × 12 repeticiones","Mantén control y estabilidad."),exercise("Rodillas arriba","3 series × 30 segundos","Mantén un ritmo manejable.",30)]
    },
    {
      id:"moverse",title:"Movimiento suave",duration:15,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"activo",intensity:"baja",muscles:"Movilidad general",symbol:"activity",benefit:"Activarse",
      exercises:[exercise("Caminar suave","5 minutos","Ritmo cómodo.",60),exercise("Movilidad de brazos","2 series × 12 repeticiones","Sin tensión."),exercise("Estirar piernas","2 series × 20 segundos","Sin llegar a dolor.",20)]
    },
    {
      id:"caminata",title:"Caminata al aire libre",duration:30,place:["airelibre"],equipment:0,
      goal:"activo",intensity:"baja",muscles:"Piernas y bienestar general",symbol:"pin",benefit:"Aire libre",
      exercises:[exercise("Caminata de calentamiento","5 minutos","Empieza a ritmo suave.",60),exercise("Caminata continua","20 minutos","Mantén un paso cómodo.",60),exercise("Enfriamiento","5 minutos","Reduce el ritmo antes de terminar.",60)]
    },
    {
      id:"fullbody",title:"Cuerpo completo",duration:45,place:["casa","gimnasio","airelibre"],equipment:0,
      goal:"activo",intensity:"moderada",muscles:"Piernas, brazos y abdomen",symbol:"activity",benefit:"Condición general",
      exercises:[exercise("Sentadillas","3 series × 12 repeticiones","Mantén el control."),exercise("Lagartijas apoyadas","3 series × 10 repeticiones","Adapta la inclinación."),exercise("Marcha rápida","5 minutos","Aumenta poco a poco el ritmo.",60),exercise("Plancha","3 series × 25 segundos","Respira de manera natural.",25)]
    }
  ];

  function readStorage(){
    try { return JSON.parse(localStorage.getItem(userKey())) || {}; }
    catch { return {}; }
  }
  const persisted = readStorage();
  const state = {
    page: user ? (persisted.onboardingDone ? "home" : "onboarding") : "auth",
    authMode: "login",
    filters: {...defaults, ...(persisted.filters || {})},
    favorites: Array.isArray(persisted.favorites) ? persisted.favorites : [],
    history: Array.isArray(persisted.history) ? persisted.history : [],
    name: user?.name || (typeof persisted.name === "string" ? persisted.name : ""),
    onboardingDone: Boolean(persisted.onboardingDone),
    onboardingStep: 0,
    routineId: "fuerza-casa",
    workout: null,
    quickEdit: null,
    surpriseMood: null,
    surpriseRoutineId: null,
    surpriseToken: 0,
    surpriseTimer: null,
    interval: null,
    toastTimeout: null
  };
  const screen = $("#screen");
  const modal = $("#app-modal");

  function saveStorage(){
    try { localStorage.setItem(userKey(), JSON.stringify({filters:state.filters, favorites:state.favorites, history:state.history, name:state.name, onboardingDone:state.onboardingDone})); }
    catch { /* El prototipo sigue funcionando aunque el navegador bloquee almacenamiento. */ }
  }
  function toast(text){
    const element = $("#toast");
    element.textContent = text;
    element.classList.add("show");
    clearTimeout(state.toastTimeout);
    state.toastTimeout = setTimeout(() => element.classList.remove("show"), 2700);
  }
  function workoutStopTimer(){
    if(state.interval){clearInterval(state.interval);state.interval = null;}
    if(state.workout) state.workout.running = false;
  }
  function navigate(page, {keepWorkout=false}={}){
    if(state.surpriseTimer){clearTimeout(state.surpriseTimer);state.surpriseTimer=null;}
    state.surpriseToken++;
    if(state.workout && !keepWorkout && page !== "detail") workoutStopTimer();
    if(!user && page !== "auth") page = "auth";
    if(modal.open)modal.close();
    if(page!=="results") state.quickEdit=null;
    state.page = page;
    render();
    screen.scrollTop = 0;
  }
  function optionGroup(title, iconName, key, opts){
    const cells = opts.map((entry) => {
      const [value,label,optionIcon] = Array.isArray(entry) ? entry : [entry.value, entry.label, entry.icon];
      return `<button type="button" class="option ${state.filters[key]===value ? "selected" : ""}" data-filter="${key}" data-value="${value}" aria-pressed="${state.filters[key]===value}">${optionIcon ? `<span class="option-mark">${icon(optionIcon)}</span>` : ""}<span>${label}</span></button>`;
    }).join("");
    return `<section class="group"><div class="group-label">${icon(iconName)}<span>${title}</span></div><div class="options ${opts.length===4 ? "four" : ""}">${cells}</div></section>`;
  }
  function firstName(){return escapeHTML((state.name || "bienvenido").split(" ")[0]);}
  function statCards(){
    const sessions=state.history.length;
    const minutes=state.history.reduce((sum,h)=>sum+(Number(h.minutes)||0),0);
    const weekStart=new Date();weekStart.setDate(weekStart.getDate()-6);weekStart.setHours(0,0,0,0);
    const week=state.history.filter(h=>new Date(h.date)>=weekStart).length;
    return [
      {iconName:"check",value:sessions,label:"Rutinas completadas"},
      {iconName:"clock",value:minutes,label:"Minutos estimados"},
      {iconName:"calendar",value:week,label:"Sesiones últimos 7 días"},
      {iconName:"save",value:state.favorites.length,label:"Guardadas"}
    ];
  }
  function renderAuth(){
    const registering = state.authMode === "register";
    return `<section class="auth-page" aria-label="Acceso a Activa">
      <div class="auth-logo"><span class="auth-logo-mark">A</span> <span>ACTIVA</span></div>
      <img class="auth-illustration" src="images/estirar.webp" alt="Ilustración de una persona realizando movilidad" />
      <p class="auth-kicker">TU ESPACIO DE MOVIMIENTO</p><h1 class="screen-title">${registering ? "Empieza hoy." : "Qué bueno verte."}</h1>
      <p class="bodycopy">${registering ? "Crea tu cuenta para tener tus rutinas y progresos en un mismo lugar." : "Inicia sesión y sigue moviéndote a tu ritmo."}</p>
      <form id="auth-form" class="auth-form">
        ${registering ? `<div class="form-field"><label for="auth-name">Tu nombre</label><input id="auth-name" name="name" autocomplete="name" maxlength="40" required placeholder="Ej. Mateo" /></div>` : ""}
        <div class="form-field"><label for="auth-email">Correo electrónico</label><input id="auth-email" type="email" name="email" autocomplete="email" required placeholder="correo@ejemplo.com" /></div>
        <div class="form-field"><label for="auth-password">Contraseña</label><input id="auth-password" type="password" name="password" minlength="6" required autocomplete="${registering ? "new-password" : "current-password"}" placeholder="${registering ? "Crea una contraseña segura" : "Tu contraseña"}" /></div>
        ${registering ? `<div class="form-field"><label for="auth-confirm">Confirma tu contraseña</label><input id="auth-confirm" type="password" name="confirm" autocomplete="new-password" required placeholder="Repite tu contraseña" /></div>
        <div class="password-rules" id="password-rules"><strong>Requisitos de contraseña</strong><span id="password-rule-length">○ 8 a 32 caracteres</span><span id="password-rule-case">○ Al menos una mayúscula y una minúscula</span><span id="password-rule-number">○ Al menos un número</span><span id="password-rule-symbol">○ Al menos un símbolo permitido: ! @ # $ % * . _ -</span><span id="password-rule-allowed">○ No se permiten espacios, acentos, emojis ni otros símbolos</span><span id="password-rule-confirm">○ Ambas contraseñas deben coincidir</span></div>` : ""}
        <p id="auth-error" class="auth-error" role="alert" hidden></p>
        <button type="submit" class="btn full">${registering ? "Crear cuenta" : "Iniciar sesión"} ${icon("next")}</button>
      </form>
      <button class="text-button" type="button" data-auth-mode="${registering ? "login" : "register"}">${registering ? "¿Ya tienes cuenta? Inicia sesión" : "¿No tienes cuenta? Regístrate"}</button>
      <p class="auth-disclaimer">Los datos se guardan únicamente en este navegador. No reutilices contraseñas personales; esta versión no tiene servidor de autenticación.</p>
    </section>`;
  }
  function renderOnboarding(){
    if(state.onboardingStep===0){
      return `<section aria-label="Tutorial inicial" class="onboarding-page clean-onboarding">
        <p class="eyebrow">BIENVENIDO A ACTIVA</p>
        <h1 class="screen-title big">Te guiamos en 3 pasos</h1>
        <p class="bodycopy">Este mini tutorial te explica qué hacer primero y qué encontrarás en cada parte de la app.</p>
        <div class="tutorial-card blur-card">
          <img class="tutorial-hero" src="images/bienvenida.svg" alt="Ilustración de bienvenida a Activa"/>
          <div class="tutorial-steps intuitive-steps">
            <article><span>1</span><div><strong>Configura tu contexto</strong><p>Elige tiempo disponible, lugar y objetivo para que Activa no te sugiera rutinas al azar.</p></div></article>
            <article><span>2</span><div><strong>Revisa las sugerencias</strong><p>En «Para ti hoy» podrás ajustar un solo filtro si quieres cambiar algo sin empezar de nuevo.</p></div></article>
            <article><span>3</span><div><strong>Inicia y retoma sesiones</strong><p>Cuando comiences una rutina, podrás continuarla después desde Inicio y revisar tu avance en Progreso.</p></div></article>
          </div>
        </div>
        <div class="tutorial-progress"><span class="dot active"></span><span class="dot"></span></div>
        <div class="home-actions-stack">
          <button type="button" class="btn full" data-action="onboarding-next">Entendido, continuar ${icon("next")}</button>
          <button type="button" class="btn subtle full" data-action="onboarding-skip">Ir a personalización</button>
        </div>
      </section>`;
    }
    return `<section aria-label="Primeros ajustes" class="onboarding-page clean-onboarding">
      <button type="button" class="back" data-action="onboarding-back">${icon("back")} Tutorial</button>
      <p class="eyebrow">PERSONALIZACIÓN INICIAL</p>
      <h1 class="screen-title big">Ajustemos tu punto de partida</h1>
      <p class="bodycopy">Solo elegiremos tres cosas para empezar. Después podrás modificar todo con calma dentro de la app.</p>
      <div class="mini-setup-intro blur-card"><strong>¿Para qué sirve esto?</strong><p>Usaremos estas respuestas para mostrarte actividades más cercanas a tu realidad desde tu primera visita.</p></div>
      ${optionGroup("¿Cuánto tiempo sueles tener?", "clock", "time", [[15,"15 min","clock"],[30,"30 min","clock"],[45,"45 min","clock"],[60,"60 min","clock"]])}
      ${optionGroup("¿Dónde te gusta ejercitarte más?", "pin", "place", [["casa","En casa","home"],["gimnasio","Gimnasio","dumbbell"],["airelibre","Aire libre","pin"]])}
      ${optionGroup("¿Cuál es tu objetivo principal?", "target", "goal", [["fuerza","Fuerza","dumbbell"],["estres","Reducir estrés","activity"],["activo","Mantenerme activo","lightning"]])}
      <div class="tutorial-progress"><span class="dot"></span><span class="dot active"></span></div>
      <button type="button" class="btn full" data-action="finish-onboarding">Comenzar con Activa ${icon("next")}</button>
    </section>`;
  }
  // Selección aleatoria independiente de los cinco filtros de la búsqueda personalizada.
  // Son actividades sin equipo, de duración breve y realizables en casa.
  const moodOptions = [
    {value:"energia", label:"Con energía", iconName:"lightning", text:"Algo dinámico"},
    {value:"tranquilo",label:"Con calma",iconName:"activity",text:"Sin tanta intensidad"},
    {value:"estres",label:"Quiero relajarme",iconName:"target",text:"Soltar tensión"},
    {value:"cualquiera",label:"Sorpréndeme",iconName:"refresh",text:"Lo que salga"}
  ];
  function surprisePool(mood){
    const pool = routines.filter(r => r.equipment===0 && r.place.includes("casa") && r.duration<=30);
    const compatible = pool.filter(r => {
      if(mood==="energia") return r.intensity!=="baja" && r.goal!=="estres";
      if(mood==="tranquilo") return r.intensity==="baja";
      if(mood==="estres") return r.goal==="estres";
      return true;
    });
    return compatible.length ? compatible : pool;
  }
  function randomRoutine(mood){
    const pool=surprisePool(mood);
    // Evita repetir la sugerencia previa si quedan otras opciones.
    const alternate=pool.filter(r=>r.id!==state.surpriseRoutineId);
    const candidates=alternate.length ? alternate : pool;
    const index=Math.floor(Math.random()*candidates.length);
    return candidates[index];
  }
  function renderHome(){
    const current = state.workout ? routines.find(r=>r.id===state.workout.id) : null;
    const weekStart=new Date();weekStart.setDate(weekStart.getDate()-6);weekStart.setHours(0,0,0,0);
    const weekCount=state.history.filter(h=>new Date(h.date)>=weekStart).length;
    const currentBlock = current ? `<section class="resume-panel blur-card" aria-label="Sesión sin terminar">
      <div class="resume-panel-head"><span class="section-badge">${icon("play")} SESIÓN EN CURSO</span><span class="micro-copy">${state.workout.index+1} / ${current.exercises.length} ejercicios</span></div>
      <div class="resume-main"><div><strong>Continúa donde te quedaste</strong><h3>${escapeHTML(current.title)}</h3><p>${escapeHTML(current.exercises[state.workout.index].name)} · Pausada al salir</p></div></div>
      <div class="progress-rail compact"><div class="progress-fill" style="width:${100*(state.workout.index/current.exercises.length)}%"></div></div>
      <button type="button" class="btn full resume-cta" data-action="resume-workout">${icon("play")} Retomar rutina</button>
    </section>` : `<section class="today-insight blur-card" aria-label="Resumen semanal"><div class="today-insight-icon">${icon("calendar")}</div><div><strong>Tu semana en movimiento</strong><p>${weekCount===0 ? "Tu primera rutina está por llegar. Empieza cuando quieras." : `Llevas ${weekCount} ${weekCount===1?"rutina terminada":"rutinas terminadas"} en los últimos 7 días. ¡Sigue así!`}</p></div><span class="today-insight-number">${weekCount}</span></section>`;
    return `<section aria-label="Inicio" class="home-page">
      <p class="eyebrow">ACTIVA · A TU RITMO</p>
      <h1 class="screen-title big">¡Hola, ${firstName()}!</h1>
      <p class="bodycopy">¿Te gustaría moverte un rato? Elige cómo quieres encontrar tu siguiente actividad.</p>
      <div class="home-hero-wrap compact-home-hero"><img class="home-hero" src="images/fuerza_casa.webp" alt="Ilustración de una persona haciendo ejercicio en casa"/><div class="home-hero-caption blur-soft"><span>ACTIVA</span><strong>A TU RITMO.</strong></div></div>
      ${currentBlock}
      <section class="home-discover blur-card" aria-label="Descubre una rutina sorpresa">
        <div class="discover-head"><div class="discover-icon">${icon("refresh")}</div><span class="mini-kicker">OPCIÓN RÁPIDA</span></div>
        <h2>¿No sabes qué hacer hoy?</h2>
        <p>Responde una sola pregunta y elegiremos una actividad diferente para ti. Sin configurar cinco filtros.</p>
        <button type="button" class="btn full" data-go="surprise">Sorpréndeme ${icon("next")}</button>
      </section>
      <button type="button" class="home-custom-link" data-go="setup"><span class="custom-icon">${icon("target")}</span><span><strong>Elegir mi rutina paso a paso</strong><small>Personaliza tiempo, lugar, equipo y objetivo</small></span>${icon("next")}</button>
    </section>`;
  }
  function renderSurprise(){
    const selection=moodOptions.find(m=>m.value===state.surpriseMood);
    return `<section class="surprise-page" aria-label="Sugerencia sorpresa">
      <button type="button" class="back" data-go="home">${icon("back")} Inicio</button>
      <p class="eyebrow">UNA PREGUNTA Y LISTO</p>
      <h1 class="screen-title">Encuentra tu próxima actividad</h1>
      <p class="bodycopy">¿Cómo te sientes hoy? Escoge una opción y dejaremos que la suerte decida entre actividades que encajen.</p>
      <div class="surprise-question blur-card">
        <div class="surprise-question-icon">${icon("activity")}</div><h2>¿Cómo te sientes hoy?</h2>
        <div class="mood-options">${moodOptions.map(m=>`<button type="button" class="mood-option ${state.surpriseMood===m.value?"chosen":""}" data-mood="${m.value}" aria-pressed="${state.surpriseMood===m.value}"><span class="mood-icon">${icon(m.iconName)}</span><span><strong>${m.label}</strong><small>${m.text}</small></span>${state.surpriseMood===m.value?icon("check"):""}</button>`).join("")}</div>
      </div>
      <div class="surprise-safety">${icon("info")} <span>Para hacerlo fácil, buscamos entre actividades de hasta 30 min, en casa y sin equipamiento. No usa tus cinco filtros personalizados.</span></div>
      <button type="button" class="btn full" data-action="find-surprise" ${selection?"":"disabled"}>Buscar una rutina para mí ${icon("next")}</button>
      <button type="button" class="text-button" data-go="setup">Prefiero configurar todo</button>
    </section>`;
  }
  function renderSurpriseLoading(){
    return `<section class="surprise-loading" aria-label="Buscando rutina para ti" aria-busy="true">
      <div class="loading-orbit" aria-hidden="true"><span>${icon("activity")}</span><i></i><i></i></div>
      <p class="eyebrow">ACTIVA EN ACCIÓN</p><h1 class="screen-title">Buscando una rutina para ti…</h1>
      <p class="bodycopy">Estamos eligiendo una actividad entre las opciones que encajan con tu respuesta.</p>
      <div class="loading-track"><span></span></div><p class="loading-caption">Revisando actividades · Preparando tu sorpresa</p>
    </section>`;
  }
  function renderSurpriseResult(){
    const r=routines.find(x=>x.id===state.surpriseRoutineId);
    if(!r)return renderSurprise();
    const mood=moodOptions.find(m=>m.value===state.surpriseMood);
    return `<section aria-label="Tu rutina sorpresa" class="surprise-result">
      <button type="button" class="back" data-go="surprise">${icon("back")} Cambiar respuesta</button>
      <p class="eyebrow">TU SORPRESA ESTÁ LISTA</p>
      <h1 class="screen-title">¡Esta es para ti!</h1>
      <p class="bodycopy">La elegimos al azar entre opciones compatibles con «${mood?mood.label:"Sorpréndeme"}».</p>
      <div class="surprise-result-card blur-card"><div class="surprise-art">${thumb(r)}</div><div class="surprise-result-details"><span class="mini-kicker">${escapeHTML(r.benefit)}</span><h2>${escapeHTML(r.title)}</h2><div class="surprise-metadata"><span>${icon("clock")} ${r.duration} min</span><span>${icon("activity")} ${nice[r.intensity]}</span></div><p>${escapeHTML(r.muscles)}</p></div></div>
      <div class="surprise-explainer blur-card">${icon("info")}<span>La selección cambia cada vez que la vuelves a pedir y no modifica tus preferencias guardadas.</span></div>
      <button type="button" class="btn full" data-routine="${r.id}">Ver ejercicios ${icon("next")}</button>
      <button type="button" class="btn subtle full" data-action="another-surprise">Probar otra sugerencia ${icon("refresh")}</button>
    </section>`;
  }
  function renderSetup(){
    return `<section aria-label="Configuración de rutina">
      <button type="button" class="back" data-go="home">${icon("back")} Volver</button>
      <p class="eyebrow">PASO 01 / PERSONALIZACIÓN</p>
      <h1 class="screen-title">Configura tu rutina</h1>
      <p class="bodycopy">Responde estas preguntas y te mostraremos actividades más cercanas a tu contexto.</p>
      <div class="setup-guides"> 
        <div class="setup-guide blur-card">${icon("clock")}<span>Tiempo</span></div>
        <div class="setup-guide blur-card">${icon("pin")}<span>Lugar</span></div>
        <div class="setup-guide blur-card">${icon("dumbbell")}<span>Equipo</span></div>
        <div class="setup-guide blur-card">${icon("target")}<span>Objetivo</span></div>
        <div class="setup-guide blur-card">${icon("chart")}<span>Intensidad</span></div>
      </div>
      ${optionGroup("Tiempo disponible", "clock", "time", [[15,"15 min","clock"],[30,"30 min","clock"],[45,"45 min","clock"],[60,"60 min","clock"]])}
      ${optionGroup("Lugar", "pin", "place", [["casa","En casa","home"],["gimnasio","Gimnasio","dumbbell"],["airelibre","Aire libre","pin"]])}
      ${optionGroup("Equipamiento", "dumbbell", "equipment", [["ninguno","Ninguno","activity"],["basico","Básico","dumbbell"],["completo","Completo","chart"]])}
      ${optionGroup("Objetivo", "target", "goal", [["fuerza","Fuerza","dumbbell"],["estres","Reducir estrés","activity"],["activo","Mantenerme activo","lightning"]])}
      ${optionGroup("Intensidad", "chart", "intensity", [["baja","Baja","activity"],["moderada","Moderada","chart"],["alta","Alta","lightning"]])}
      <button type="button" class="btn full actions-bottom" data-go="results">Ver recomendaciones ${icon("next")}</button>
      <p class="hint">Puedes modificar estas opciones siempre que quieras.</p>
    </section>`;
  }
  function eligible(r){
    return r.duration <= state.filters.time && r.place.includes(state.filters.place) && r.equipment <= equipmentRank[state.filters.equipment];
  }
  // KNN de catálogo: cada rutina es un ejemplo y se ordena por distancia al contexto del usuario.
  // Distancia ponderada de variables categóricas y numéricas normalizadas; k=3 vecinos más cercanos.
  // Las restricciones de tiempo, lugar y equipo se aplican ANTES de calcular distancias.
  function score(r){
    const f=state.filters;
    const goalDistance=r.goal===f.goal?0:1;
    const intensityDistance=Math.abs(intensityRank[r.intensity]-intensityRank[f.intensity])/2;
    const timeDistance=Math.abs(r.duration-f.time)/Math.max(f.time,15);
    const equipmentDistance=Math.abs(r.equipment-equipmentRank[f.equipment])/2;
    const distance=0.58*goalDistance+0.24*intensityDistance+0.14*timeDistance+0.04*equipmentDistance;
    return 1/(1+distance);
  }
  function recommendations(){
    const candidates = routines.filter(eligible).sort((a,b) => score(b)-score(a));
    // Tres vecinos cercanos, dando prioridad al objetivo principal.
    return candidates.slice(0,3);
  }
  function thumb(r){
    const artwork = {
      "fuerza-casa":"fuerza_casa", "fuerza-express":"saltar", "fuerza-dinamica":"fuerza_casa",
      "resistencia":"saltar", "mancuernas":"mancuernas", "gimnasio":"mancuernas",
      "movilidad":"estirar", "pausa":"relajacion", "desconexion":"estirar",
      "cardio":"correr", "cardio-corto":"saltar", "cardio-alto":"saltar",
      "moverse":"estirar", "caminata":"correr", "fullbody":"fuerza_casa"
    };
    const file = artwork[r.id] || "fuerza_casa";
    return `<div class="thumb"><img src="images/${file}.webp" alt="Ilustración de ${escapeHTML(r.title)}" loading="lazy" /></div>`;
  }
  function routineCard(r, buttonText="Ver rutina"){
    return `<article class="routine-card"><div class="card-main">${thumb(r)}<div class="card-info">
      <span class="card-category">${r.benefit}</span><h3>${r.title}</h3>
      <div class="meta">${icon("clock")}<span>${r.duration} min</span></div>
      <div class="meta">${icon("activity")}<span>${r.muscles}</span></div>
      <button type="button" class="btn small" data-routine="${r.id}">${buttonText}</button>
    </div></div></article>`;
  }
  function renderResults(){
    const f=state.filters;
    const chips = [
      ["time","clock", `${f.time} min`],
      ["place","home", nice[f.place]],
      ["equipment","dumbbell", f.equipment==="ninguno" ? "Sin equipamiento" : `Equipo ${nice[f.equipment].toLowerCase()}`],
      ["intensity","chart",`Intensidad ${nice[f.intensity].toLowerCase()}`]
    ];
    const results = recommendations();
    const quickEditors = {
      time: [ [15,"15 min","clock"],[30,"30 min","clock"],[45,"45 min","clock"],[60,"60 min","clock"] ],
      place: [["casa","En casa","home"],["gimnasio","Gimnasio","dumbbell"],["airelibre","Aire libre","pin"]],
      equipment: [["ninguno","Ninguno","activity"],["basico","Básico","dumbbell"],["completo","Completo","chart"]],
      intensity: [["baja","Baja","activity"],["moderada","Moderada","chart"],["alta","Alta","lightning"]]
    };
    const quickTitles = {time:"Tiempo", place:"Lugar", equipment:"Equipamiento", intensity:"Intensidad"};
    return `<section aria-label="Recomendaciones" class="results-page">
      <button type="button" class="back" data-go="home">${icon("back")} Volver</button>
      <p class="eyebrow">ELEGIDAS PARA TI</p>
      <h1 class="screen-title">Para ti hoy</h1>
      <p class="bodycopy">Si algo no te convence, toca solo el filtro que quieras cambiar. No necesitas volver a configurar todo.</p>
      <div class="filter-grid quick-filter-grid">${chips.map(([key,name,text])=>`<button type="button" class="filter-chip ${state.quickEdit===key ? "is-editing" : ""}" data-quick="${key}" title="Modificar ${key}">${icon(name)}<span>${text}</span>${icon("edit")}</button>`).join("")}</div>
      ${state.quickEdit ? `<div class="quick-editor blur-card"><div class="quick-editor-head"><strong>Editar ${quickTitles[state.quickEdit]}</strong><button type="button" class="small-link" data-action="close-quick">Listo</button></div><div class="options ${quickEditors[state.quickEdit].length===4 ? "four" : ""}">${quickEditors[state.quickEdit].map(entry=>{const [value,label,ic]=entry; const active = state.filters[state.quickEdit]===value; return `<button type="button" class="option ${active ? "selected" : ""}" data-filter="${state.quickEdit}" data-value="${value}"><span class="option-mark">${icon(ic)}</span><span>${label}</span></button>`;}).join("")}</div></div>` : ""}
      <p class="result-caption">${results.length} opciones para tu objetivo: ${nice[f.goal].toLowerCase()}</p>
      <div class="card-list">${results.length ? results.map((r,i)=>routineCard(r, i===0 ? "Ver rutina" : i===1 ? "Comenzar" : "Ver opción")).join("") : `<div class="empty">No hay rutinas compatibles con esas opciones. <button type="button" class="small-link" data-go="setup">Abrir configuración completa</button></div>`}</div>
      <button type="button" class="text-button" data-go="setup">Abrir configuración completa</button>
    </section>`;
  }
  function currentRoutine(){return routines.find(r=>r.id===state.routineId) || routines[0];}
  function renderWorkout(r){
    const w=state.workout;
    if(!w || w.id!==r.id) return "";
    const item=r.exercises[w.index];
    const time=`${String(Math.floor(w.secondsLeft/60)).padStart(2,"0")}:${String(w.secondsLeft%60).padStart(2,"0")}`;
    const fresh = !w.running && w.secondsLeft===item.timer;
    const primaryLabel = w.running ? "Pausar" : (fresh ? "Iniciar" : "Continuar");
    const helpText = w.running ? "Temporizador en marcha" : (fresh ? "Listo para comenzar" : w.secondsLeft===0 ? "Tiempo terminado" : "Temporizador en pausa");
    return `<section id="workout-panel" class="workout-panel" aria-label="Temporizador de rutina">
      <div class="workout-header-strip blur-card"><span>${icon("list")} Ejercicio ${w.index+1} de ${r.exercises.length}</span><span>${icon("clock")} ${item.timer}s</span></div>
      <div class="progress-rail"><div id="workout-progress" class="progress-fill" style="width:${100*(w.index+1)/r.exercises.length}%"></div></div>
      <h3>${escapeHTML(item.name)}</h3>
      <p class="hint">${escapeHTML(item.quantity)}. ${escapeHTML(item.help)}</p>
      <div class="timer-display" id="timer-display" role="timer">${time}</div>
      <p class="timer-help" id="timer-help">${helpText} · Ajusta tu ritmo</p>
      <div class="timer-controls">
        <button type="button" class="btn small" data-workout="toggle">${icon(w.running ? "pause" : "play")} ${primaryLabel}</button>
        <button type="button" class="btn small subtle" data-workout="reset">${icon("refresh")} Reiniciar rutina</button>
        <button type="button" class="btn small subtle" data-workout="prev" ${w.index===0 ? "disabled" : ""}>Anterior</button>
        <button type="button" class="btn small" data-workout="next">${w.index+1===r.exercises.length ? "Finalizar ✓" : "Siguiente →"}</button>
      </div>
      <button type="button" class="small-link" data-workout="cancel">Cancelar sesión</button>
    </section>`;
  }
  function renderDetail(){
    const r=currentRoutine();
    const saved=state.favorites.includes(r.id);
    const list = r.exercises.map((e,index)=>`<article class="exercise"><span class="exercise-art">${String(index+1).padStart(2,"0")}</span><div><h3>${index+1}. ${escapeHTML(e.name)}</h3><p>${escapeHTML(e.quantity)}</p></div></article>`).join("");
    return `<section aria-label="Detalle de rutina">
      <button type="button" class="back" data-go="results">${icon("back")} Recomendaciones</button>
      <p class="eyebrow">TU ENTRENAMIENTO</p>
      <div class="detail-summary">${thumb(r)}<div>
        <h1>${r.title}</h1>
        <div class="meta">${icon("clock")}<span>${r.duration} min</span></div>
        <div class="meta">${icon("chart")}<span>${nice[r.intensity]}</span></div>
        <div class="meta">${icon("dumbbell")}<span>${r.muscles}</span></div>
      </div></div>
      <div class="tags"><span class="tag">${nice[r.goal]}</span><span class="tag blur-soft">${r.benefit}</span></div>
      <div class="section-heading"><h2>Ejercicios</h2><span class="tag">${r.exercises.length} actividades</span></div>
      <div class="exercise-list">${list}</div>
      <div class="info-panel blur-card"><strong>${icon("info")} Técnica correcta</strong><p>Descansa alrededor de 30 segundos entre ejercicios. Haz los movimientos con control. Detente si sientes dolor o mareo. Esta app propone actividad recreativa, no indicaciones médicas.</p></div>
      <div class="action-row"><button type="button" class="btn" data-workout="start">${icon("play")} ${state.workout?.id===r.id ? "Comenzar de nuevo" : "Iniciar rutina"}</button><button type="button" class="btn subtle small" data-save="${r.id}">${icon(saved ? "check" : "save")} ${saved ? "Guardada" : "Guardar"}</button></div>
      ${renderWorkout(r)}
    </section>`;
  }
  function renderProgressPage(){
    const stats = statCards();
    const sessions=state.history.length;
    return `<section aria-label="Progreso">
      <p class="eyebrow">SEGUIMIENTO</p>
      <h1 class="screen-title">Tu progreso</h1>
      <p class="bodycopy">Aquí se guardan tus sesiones completadas, el tiempo estimado de entrenamiento y tu historial reciente.</p>
      <div class="progress-banner blur-card">${icon("chart")} <div><strong>Resumen de actividad</strong><p>Todo lo que completas en Activa se registra en este dispositivo.</p></div></div>
      <div class="stat-grid page-stats">${stats.map(s=>`<article class="stat stat-icon"><div class="stat-icon-wrap">${icon(s.iconName)}</div><strong>${s.value}</strong><span>${s.label}</span></article>`).join("")}</div>
      <div class="section-heading"><h2>Historial</h2><span class="tag">${sessions} registro${sessions===1?"":"s"}</span></div>
      ${sessions ? `<div class="history-list">${state.history.slice(0,15).map(h=>`<div class="history-row"><div class="history-icon">${icon("calendar")}</div><div><strong>${escapeHTML(h.title)}</strong><small>${new Date(h.date).toLocaleDateString("es-MX",{year:"numeric",month:"short",day:"numeric"})} · ${Number(h.minutes)||0} min aprox.</small></div></div>`).join("")}</div>` : `<div class="empty large-empty"><div class="empty-icon">${icon("chart")}</div><strong>Aún no has completado ninguna rutina</strong><p>Cuando termines tu primera sesión, aquí verás tu historial y tus estadísticas.</p><button type="button" class="btn small" data-go="setup">Ir a configurar rutina</button></div>`}
      <div class="soft-panel note-panel blur-card"><div class="mini-badge">${icon("save")}</div><p>Para consultar tus rutinas guardadas, entra a <strong>Perfil → Mis rutinas guardadas</strong>.</p></div>
    </section>`;
  }
  function renderProfilePage(){
    const savedList=state.favorites.map(id=>routines.find(r=>r.id===id)).filter(Boolean);
    const stats = [
      {label:"Guardadas", value:savedList.length, iconName:"save"},
      {label:"Completadas", value:state.history.length, iconName:"check"}
    ];
    return `<section aria-label="Mi perfil" class="profile-page">
      <p class="eyebrow">MI CUENTA</p>
      <h1 class="screen-title">Perfil</h1>
      <section class="profile-overview blur-card"><div class="profile-avatar">${escapeHTML((state.name || "U").charAt(0).toUpperCase())}</div><div class="profile-main"><strong>${escapeHTML(state.name || "Mi cuenta")}</strong><p>${escapeHTML(user.email)}</p><div class="profile-stats-mini">${stats.map(s=>`<span class="profile-mini-pill blur-soft">${icon(s.iconName)} ${s.value} ${s.label}</span>`).join("")}</div></div></section>
      <section class="profile-block blur-card"><div class="profile-block-head"><h2>Mi base actual</h2><button type="button" class="btn small subtle" data-go="setup">Editar</button></div><p class="profile-summary-line">${state.filters.time} min · ${nice[state.filters.place]} · ${nice[state.filters.goal]} · ${nice[state.filters.intensity]}</p><p class="profile-help-copy">Estas preferencias se usan para orientarte con sugerencias más relevantes.</p></section>
      <section class="profile-block"><div class="profile-block-head"><h2>Mis rutinas guardadas</h2><span class="tag blur-soft">${savedList.length}</span></div><p class="profile-help-copy">Guarda aquí las rutinas que quieras revisar después o repetir otro día.</p>${savedList.length ? `<div class="saved-routines">${savedList.map(r=>`<article class="saved-routine blur-card">${thumb(r)}<div class="saved-routine-info"><strong>${escapeHTML(r.title)}</strong><small>${r.duration} min · ${nice[r.intensity]}</small><div class="saved-actions"><button type="button" class="btn small" data-routine="${r.id}">Ver rutina</button><button type="button" class="btn small subtle" data-unsave="${r.id}" aria-label="Quitar ${escapeHTML(r.title)} de guardadas">Quitar</button></div></div></article>`).join("")}</div>` : `<div class="saved-empty blur-card"><span class="saved-empty-icon">♡</span><strong>Aún no has guardado rutinas</strong><p>Cuando pulses «Guardar» en los detalles de una rutina, aparecerá aquí.</p><button type="button" class="btn small" data-go="results">Explorar sugerencias</button></div>`}</section>
      <section class="profile-block"><div class="profile-block-head"><h2>Datos de mi cuenta</h2></div><form id="profile-form"><div class="form-field"><label for="user-name">Nombre para mostrar</label><input id="user-name" name="name" maxlength="40" autocomplete="given-name" value="${escapeHTML(state.name)}" placeholder="Escribe tu nombre"></div><button class="btn full" type="submit">${icon("check")} Actualizar nombre</button></form></section>
      <section class="profile-block blur-card privacy-panel"><div class="profile-block-head"><h2>Privacidad local</h2></div><p class="profile-help-copy">Tu historial, tus preferencias y tus guardados se conservan en este navegador. No se envían a un servidor.</p></section>
      <button type="button" class="btn small logout-button" data-modal-action="logout">Cerrar sesión</button>
    </section>`;
  }
  function renderSearchPage(){
    const categories=[
      ["Fuerza","dumbbell","fuerza"],["Cardio","lightning","cardio"],["Movilidad","activity","movilidad"],["Gimnasio","chart","gimnasio"]
    ];
    return `<section aria-label="Buscar rutinas" class="search-page"><p class="eyebrow">EXPLORA</p><h1 class="screen-title">Buscar rutinas</h1><p class="bodycopy">Explora por nombre, grupo muscular o categoría.</p><div class="search-hero blur-card"><div><strong>Encuentra una opción rápida</strong><p>Busca una rutina según tu energía, tu objetivo o el equipo que tengas disponible.</p></div>${icon("search")}</div><div class="form-field search-field"><label for="search-routines">Buscar por nombre o grupo muscular</label><input id="search-routines" type="search" placeholder="Ejemplo: cardio, fuerza..." autocomplete="off"></div><div class="category-row">${categories.map(([label,ic,q])=>`<button type="button" class="category-chip blur-soft" data-search-term="${q}">${icon(ic)}<span>${label}</span></button>`).join("")}</div><div id="search-matches"></div></section>`;
  }
  function render(){
    const map = {auth:renderAuth,onboarding:renderOnboarding,home:renderHome,surprise:renderSurprise,surpriseLoading:renderSurpriseLoading,surpriseResult:renderSurpriseResult,setup:renderSetup,results:renderResults,detail:renderDetail,progress:renderProgressPage,profile:renderProfilePage,search:renderSearchPage};
    screen.innerHTML = map[state.page]();
    screen.classList.remove("page-enter"); void screen.offsetWidth; screen.classList.add("page-enter");
    document.querySelector(".bottom-nav").hidden = !user || state.page==="onboarding";
    document.querySelectorAll("[data-nav]").forEach(button=>button.classList.toggle("active",button.dataset.nav===state.page));
    if(state.page==="search") renderSearchResults("");
  }
  function openRoutine(id){
    if(!routines.find(r=>r.id===id))return;
    if(state.workout && state.workout.id!==id){workoutStopTimer();state.workout=null;}
    state.routineId=id;
    if(modal.open) modal.close();
    navigate("detail",{keepWorkout:true});
  }
  function timerStart(){
    workoutStopTimer();
    state.workout.running=true;
    state.interval=setInterval(()=>{
      const w=state.workout;
      if(!w || !w.running){workoutStopTimer();return;}
      w.secondsLeft=Math.max(0,w.secondsLeft-1);
      const display=$("#timer-display");
      if(display)display.textContent=`${String(Math.floor(w.secondsLeft/60)).padStart(2,"0")}:${String(w.secondsLeft%60).padStart(2,"0")}`;
      if(w.secondsLeft===0){workoutStopTimer();render();toast("Tiempo terminado. Puedes pasar al siguiente ejercicio.");}
    },1000);
  }
  function workoutAction(action){
    const r=currentRoutine();
    if(action==="start"){
      workoutStopTimer();
      state.workout={id:r.id,index:0,secondsLeft:r.exercises[0].timer,running:false};
      timerStart();render();toast("Rutina iniciada. ¡Tú puedes!");
      $("#workout-panel")?.scrollIntoView({block:"nearest",behavior:"smooth"});
      return;
    }
    const w=state.workout;
    if(!w || w.id!==r.id){toast("Primero inicia una rutina.");return;}
    if(action==="toggle"){
      if(w.running)workoutStopTimer();else {if(w.secondsLeft===0)w.secondsLeft=r.exercises[w.index].timer;timerStart();}
    }else if(action==="reset"){
      workoutStopTimer();w.index=0;w.secondsLeft=r.exercises[0].timer;
    }else if(action==="prev"){
      workoutStopTimer();w.index=Math.max(0,w.index-1);w.secondsLeft=r.exercises[w.index].timer;
    }else if(action==="next"){
      workoutStopTimer();
      if(w.index===r.exercises.length-1){
        state.history.unshift({id:r.id,title:r.title,date:new Date().toISOString(),minutes:r.duration});
        state.history=state.history.slice(0,100);
        saveStorage();state.workout=null;render();toast("¡Rutina completada! Se guardó en tu progreso.");return;
      }
      w.index++;w.secondsLeft=r.exercises[w.index].timer;
    }else if(action==="cancel"){
      workoutStopTimer();state.workout=null;render();toast("Sesión cancelada.");return;
    }
    render();
  }
  function openModal(which){
    if(modal.open)modal.close();
    const title=$("#modal-title");
    const content=$("#modal-content");
    const activeNav=document.querySelector(`[data-nav="${which}"]`);
    document.querySelectorAll("[data-nav]").forEach(button=>button.classList.toggle("active",button===activeNav));
    if(which==="progress"){
      title.textContent="Tu progreso";
      const sessions=state.history.length;
      const minutes=state.history.reduce((sum,h)=>sum+(Number(h.minutes)||0),0);
      const weekStart=new Date();weekStart.setDate(weekStart.getDate()-6);weekStart.setHours(0,0,0,0);
      const week=state.history.filter(h=>new Date(h.date)>=weekStart).length;
      content.innerHTML=`<p class="modal-copy">Tus sesiones completadas se guardan en este dispositivo.</p>
        <div class="stat-grid"><div class="stat"><strong>${sessions}</strong><span>Rutinas completadas</span></div><div class="stat"><strong>${minutes}</strong><span>Minutos estimados</span></div><div class="stat"><strong>${week}</strong><span>Sesiones últimos 7 días</span></div><div class="stat"><strong>${state.favorites.length}</strong><span>Favoritas</span></div></div>
        <h3>Historial</h3>${sessions ? state.history.slice(0,15).map(h=>`<div class="history-row"><strong>${escapeHTML(h.title)}</strong><small>${new Date(h.date).toLocaleDateString("es-MX",{year:"numeric",month:"short",day:"numeric"})} · ${Number(h.minutes)||0} min aprox.</small></div>`).join("") : `<div class="empty">Todavía no has completado ninguna rutina. Inicia una para registrar tu progreso.</div>`}
        <p class="modal-copy">Para consultar tus rutinas guardadas, entra a <strong>Perfil → Mis rutinas guardadas</strong>.</p>`;
    }else if(which==="profile"){
      title.textContent="Mi perfil";
      const savedList=state.favorites.map(id=>routines.find(r=>r.id===id)).filter(Boolean);
      content.innerHTML=`<section class="profile-overview"><div class="profile-avatar">${escapeHTML((state.name || "U").charAt(0).toUpperCase())}</div><div><strong>${escapeHTML(state.name || "Mi cuenta")}</strong><p>${escapeHTML(user.email)}</p></div></section>
        <h3 class="profile-section-title">Mis rutinas guardadas <span class="saved-count">${savedList.length}</span></h3>
        <p class="modal-copy">Aquí están las rutinas que marcaste con «Guardar». Puedes abrirlas cuando quieras o eliminarlas de esta lista.</p>
        ${savedList.length ? `<div class="saved-routines">${savedList.map(r=>`<article class="saved-routine">${thumb(r)}<div class="saved-routine-info"><strong>${escapeHTML(r.title)}</strong><small>${r.duration} min · ${nice[r.intensity]}</small><div class="saved-actions"><button type="button" class="btn small" data-routine="${r.id}">Ver rutina</button><button type="button" class="btn small subtle" data-unsave="${r.id}" aria-label="Quitar ${escapeHTML(r.title)} de guardadas">Quitar</button></div></div></article>`).join("")}</div>` : `<div class="saved-empty"><span class="saved-empty-icon">♡</span><strong>Aún no has guardado rutinas</strong><p>Cuando encuentres una que te guste, pulsa «Guardar» en sus detalles y aparecerá aquí.</p><button type="button" class="btn small" data-profile-explore="1">Buscar rutinas</button></div>`}
        <h3 class="profile-section-title">Datos de mi cuenta</h3>
        <p class="modal-copy">Puedes cambiar el nombre que aparece en el saludo de Inicio.</p>
        <form id="profile-form"><div class="form-field"><label for="user-name">Nombre para mostrar</label><input id="user-name" name="name" maxlength="40" autocomplete="given-name" value="${escapeHTML(state.name)}" placeholder="Escribe tu nombre"></div>
        <button class="btn full" type="submit">${icon("check")} Actualizar nombre</button></form>
        <p class="profile-privacy-note">Tu historial y tus rutinas guardadas se conservan en este navegador. Para cambiar el tiempo o el tipo de ejercicio, utiliza «Configura tu rutina» desde Inicio.</p>
        <button type="button" class="btn small logout-button" data-modal-action="logout">Cerrar sesión</button>`;
    }else if(which==="search"){
      title.textContent="Buscar rutinas";
      content.innerHTML=`<div class="form-field"><label for="search-routines">Buscar por nombre o grupo muscular</label><input id="search-routines" type="search" placeholder="Ejemplo: cardio, fuerza..." autocomplete="off"></div><div id="search-matches"></div>`;
      renderSearchResults("");
    }
    modal.showModal();
  }
  function renderSearchResults(query){
    const target=$("#search-matches");if(!target)return;
    const q=query.trim().toLocaleLowerCase("es-MX");
    const matches=routines.filter(r=>`${r.title} ${r.muscles} ${r.benefit}`.toLocaleLowerCase("es-MX").includes(q));
    target.innerHTML=matches.length ? `<div class="search-count">${matches.length} resultado${matches.length===1?"":"s"}</div><div class="search-results-grid">${matches.map(r=>`<article class="search-card blur-card">${thumb(r)}<div class="search-card-copy"><p class="search-tag">${r.benefit}</p><strong>${r.title}</strong><small>${r.duration} min · ${nice[r.intensity]} · ${r.muscles}</small><div class="search-card-actions"><span class="mini-pill">${nice[r.goal]}</span><button type="button" class="btn small" data-routine="${r.id}">Ver</button></div></div></article>`).join("")}</div>` : `<div class="empty large-empty"><div class="empty-icon">${icon("search")}</div><strong>No encontramos rutinas con ese nombre</strong><p>Prueba con palabras como fuerza, cardio, piernas o relajación.</p></div>`;
  }

  document.addEventListener("click",(event)=>{
    const button=event.target.closest("button");
    if(!button)return;
    if(button.dataset.authMode){state.authMode=button.dataset.authMode;render();return;}
    if(button.dataset.mood){state.surpriseMood=button.dataset.mood;render();return;}
    if(button.dataset.action==="find-surprise" || button.dataset.action==="another-surprise"){
      if(!state.surpriseMood)return;
      const token=++state.surpriseToken;
      state.page="surpriseLoading";render();screen.scrollTop=0;
      state.surpriseTimer=setTimeout(()=>{
        if(token!==state.surpriseToken || state.page!=="surpriseLoading")return;
        const choice=randomRoutine(state.surpriseMood);
        state.surpriseRoutineId=choice.id;
        state.surpriseTimer=null;
        state.page="surpriseResult";render();screen.scrollTop=0;
      },1800);
      return;
    }
    if(button.dataset.action==="close-quick"){state.quickEdit=null;render();return;}
    if(button.dataset.action==="onboarding-next"){state.onboardingStep=1;render();return;}
    if(button.dataset.action==="onboarding-skip"){state.onboardingStep=1;render();return;}
    if(button.dataset.action==="onboarding-back"){state.onboardingStep=0;render();return;}
    if(button.dataset.action==="resume-workout"){if(state.workout){state.routineId=state.workout.id;navigate("detail",{keepWorkout:true});}return;}
    if(button.dataset.action==="finish-onboarding"){state.onboardingDone=true;saveStorage();navigate("home");toast("Preferencias guardadas.");return;}
    if(!user && (button.dataset.go || button.dataset.nav || button.dataset.modal)) {toast("Primero inicia sesión.");return;}
    if(button.dataset.quick){state.quickEdit = state.quickEdit===button.dataset.quick ? null : button.dataset.quick; render(); return;}
    if(button.dataset.searchTerm){const input=$("#search-routines"); if(input){input.value=button.dataset.searchTerm; renderSearchResults(button.dataset.searchTerm);} return;}
    if(button.dataset.go){
      if(button.dataset.go==="detail" && !routines.find(r=>r.id===state.routineId))state.routineId="fuerza-casa";
      navigate(button.dataset.go);return;
    }
    if(button.dataset.filter){
      const {filter,value}=button.dataset;
      state.filters[filter]=filter==="time" ? Number(value) : value;
      saveStorage();
      if(state.page==="results") state.quickEdit=filter;
      render();return;
    }
    if(button.dataset.routine){openRoutine(button.dataset.routine);return;}
    if(button.dataset.profileExplore){if(modal.open)modal.close();navigate("setup");return;}
    if(button.dataset.unsave){
      const r=routines.find(x=>x.id===button.dataset.unsave);
      if(!r)return;
      state.favorites=state.favorites.filter(id=>id!==r.id);
      saveStorage();if(state.page!=="profile") navigate("profile"); else render();toast("Se quitó «"+r.title+"» de tus guardadas.");return;
    }
    if(button.dataset.save){
      const id=button.dataset.save;
      if(state.favorites.includes(id)){state.favorites=state.favorites.filter(x=>x!==id);toast("Rutina quitada de tus guardadas.");}
      else {state.favorites.push(id);toast("Guardada. La encontrarás en Perfil → Mis rutinas guardadas.");}
      saveStorage();render();return;
    }
    if(button.dataset.workout){workoutAction(button.dataset.workout);return;}
    if(button.dataset.modal){openModal(button.dataset.modal);return;}
    if(button.dataset.nav){navigate(button.dataset.nav,{keepWorkout:button.dataset.nav==="detail"});return;}
    if(button.dataset.modalAction==="logout"){
      workoutStopTimer();state.workout=null;if(modal.open)modal.close();user=null;localStorage.removeItem(SESSION_KEY);
      state.authMode="login";navigate("auth");toast("Sesión cerrada.");return;
    }
  });
  document.addEventListener("submit",async(event)=>{
    if(event.target.id==="auth-form"){
      event.preventDefault();
      const form=event.target;
      const error=$("#auth-error");
      const email=form.elements.email.value.trim().toLowerCase();
      const password=form.elements.password.value;
      const accounts=authRead();
      const registering=state.authMode==="register";
      const submit=form.querySelector("[type=submit]");submit.disabled=true;
      try {
        if(registering){
          const invalidPassword = passwordError(password);
          if(invalidPassword) throw new Error(invalidPassword);
          if(password !== form.elements.confirm.value) throw new Error("Las contraseñas no coinciden.");
          if(accounts[email]) throw new Error("Ese correo ya está registrado en este navegador.");
          const name=form.elements.name.value.trim();
          if(name.length<2)throw new Error("Escribe un nombre de al menos dos letras.");
          const random=new Uint8Array(12);if(window.crypto?.getRandomValues)crypto.getRandomValues(random);else for(let i=0;i<random.length;i++)random[i]=Math.floor(Math.random()*256);const salt=Array.from(random, x=>x.toString(16).padStart(2,"0")).join("");
          accounts[email]={name,salt,hash:await hashPassword(password,salt)};
          authSave(accounts);
        }else{
          if(!accounts[email] || await hashPassword(password,accounts[email].salt)!==accounts[email].hash)throw new Error("Correo o contraseña incorrectos.");
        }
        user={email,name:accounts[email].name};localStorage.setItem(SESSION_KEY,email);
        const saved=readStorage();
        state.filters={...defaults,...(saved.filters||{})};
        state.favorites=Array.isArray(saved.favorites)?saved.favorites:[];
        state.history=Array.isArray(saved.history)?saved.history:[];
        state.name=user.name;
        state.onboardingDone = registering ? false : Boolean(saved.onboardingDone);
        state.onboardingStep = 0;
        navigate(state.onboardingDone ? "home" : "onboarding");toast(registering?"¡Cuenta creada! Bienvenido.":"¡Bienvenido de nuevo!");
      }catch(err){error.textContent=err.message || "No fue posible entrar.";error.hidden=false;submit.disabled=false;}
      return;
    }
    if(event.target.id!=="profile-form")return;
    event.preventDefault();state.name=$("#user-name").value.trim() || user.name;
    const accounts=authRead();if(accounts[user.email]){accounts[user.email].name=state.name;authSave(accounts);user.name=state.name;}
    saveStorage();toast("Perfil guardado.");render();
  });
  document.addEventListener("input",(event)=>{
    if(event.target.id==="search-routines")renderSearchResults(event.target.value);
    if(event.target.id==="auth-password" || event.target.id==="auth-confirm") {
      const p=document.querySelector("#auth-password")?.value || "";
      const confirm=document.querySelector("#auth-confirm")?.value || "";
      const checks = {
        length:p.length>=8 && p.length<=32,
        case:/[A-Z]/.test(p) && /[a-z]/.test(p),
        number:/[0-9]/.test(p),
        symbol:/[!@#$%*._-]/.test(p),
        allowed:p.length>0 && PASSWORD_ALLOWED.test(p),
        confirm:confirm.length>0 && p===confirm
      };
      Object.entries(checks).forEach(([k,ok])=>{
        const rule=document.querySelector(`#password-rule-${k}`);
        if(!rule)return;
        rule.classList.toggle("rule-ok",ok);
        rule.textContent=(ok?"✓ ":"○ ")+rule.textContent.slice(2);
      });
      const e=document.querySelector("#auth-error");
      if(e && !e.hidden){e.hidden=true;e.textContent="";}
    }
  });
  $("#close-modal").addEventListener("click",()=>modal.close());
  modal.addEventListener("close",()=>{
    document.querySelectorAll("[data-nav]").forEach(button=>button.classList.toggle("active",button.dataset.nav===state.page));
  });
  render();
})();
