// ============================================================
//  SLIDE INTRODUTTIVE
// ============================================================

const INTRO_SLIDES = [
  { image: 'assets/Storia_1.png', speaker: 'Cilla', text: 'Questo è il Ferrario e compie gli anni il 26 Aprile.', btn: '▶', sound: null },
  { image: 'assets/Storia_2.png', speaker: 'Cilla', text: 'La gente di solito ama festeggiare il proprio compleanno...ma non il Ferrario.', btn: '▶', sound: 'assets/Storia_2.mp3' },
  { image: 'assets/Storia_3.png', speaker: 'Cilla', text: 'Ecco appunto. Ehi no Ferrario torna qui! Dove stai andando?', btn: '▶', sound: 'assets/Storia_3.mp3' },
  { image: 'assets/Storia_4.png', speaker: 'Cilla', text: 'Ogni anno la stessa storia...bisogna ritrovarlo e trascinarlo alla sua festa!', btn: '▶', sound: null }
];

// ============================================================
//  DATI DELLE SCENE
// ============================================================

const SCENES = [
  {
    id: 1, bg: 'assets/Sfondo.png',
    objects: [
      { id: 'finestra', hasAndrea: false, sound: 'assets/Finestra.mp3', dialog: { speaker: 'Cilla', text: 'Pensavo che il Ferrario si fosse nascosto sul balcone, invece mi ritrovo Tashi che fa la medusa, un grande classico.' } },
      { id: 'lampada',  hasAndrea: false, sound: 'assets/Lampada.mp3',  dialog: { speaker: 'Cilla', text: 'Ho sempre trovato molto romantica la luce di quella lampada, però non vedo come accenderla possa aiutare a ritrovare il Ferrario.' } },
      { id: 'cuscino',  hasAndrea: false, sound: 'assets/Cuscino.mp3',  dialog: { speaker: 'Cilla', text: 'È Psyduck! In effetti sarebbe stato impossibile nascondersi così bene dietro un cuscino. Magari con un effetto Ferrario...' } },
      { id: 'scatola',  hasAndrea: false, sound: 'assets/Scatola.mp3',  dialog: { speaker: 'Cilla', text: 'Beh che dire...un grande, lungo e spesso arnese. Il Ferrario ha buon gusto.' } }
    ]
  },
  {
    id: 2, bg: 'assets/Sfondo_2.png',
    objects: [
      { id: 'macchina', hasAndrea: false, sound: 'assets/Macchina.mp3', dialog: { speaker: 'Macchina', text: 'Wow qualcuno che suona il clacson? Sicuramente non è il Ferrario.' } },
      { id: 'pilato',   hasAndrea: false, sound: 'assets/Pilato.mp3',   dialog: { speaker: 'Cilla', text: 'Christian Pilato?! Che emozione è proprio lui, e che bella schiena! Difficile dire se sia a conoscenza del nascondiglio di Andre, il mio linguaggio binario è alquanto arrugginito.' } }
    ]
  },
  {
    id: 3, bg: 'assets/Sfondo_3.png',
    objects: [
      { id: 'tfp', hasAndrea: true, sound: 'assets/TFP.mp3', dialog: { speaker: 'Cilla', text: 'Eccoti Ferrario! Sapevo di trovarti al Tempio del Futuro Perduto. Ora basta scappare, vieni a festeggiare!' } }
    ]
  }
];

// ============================================================
//  STATO
// ============================================================

let currentIntroSlide = 0;
let currentSceneIndex = 0;
let clickedInScene    = [];
let isTyping          = false;
let typewriterTimeout = null;
let nextSceneCallback = null;

// ============================================================
//  AUDIO
// ============================================================

let currentAudio = null;

function playSound(src, loop) {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (!src) return null;
  const audio = new Audio(src);
  audio.loop  = !!loop;
  audio.play().catch(() => {});
  currentAudio = audio;
  return audio;
}

function fadeTitleAudio(duration) {
  if (!currentAudio) return;
  const audio    = currentAudio;
  const startVol = audio.volume;
  const steps    = 30;
  const stepTime = duration / steps;
  let   step     = 0;
  const id = setInterval(() => {
    step++;
    audio.volume = Math.max(0, startVol * (1 - step / steps));
    if (step >= steps) {
      clearInterval(id);
      audio.pause();
      if (currentAudio === audio) currentAudio = null;
    }
  }, stepTime);
}

// ============================================================
//  ANIMAZIONE TITOLO — alterna Title.png e Title_2.png
// ============================================================

let titleAnimInterval = null;
const TITLE_FRAMES = ['assets/Title.png', 'assets/Title_2.png'];
let titleFrame = 0;

function startTitleAnimation() {
  // Precarica entrambi i frame
  TITLE_FRAMES.forEach(src => { const i = new Image(); i.src = src; });

  const imgEl = document.getElementById('title-image');
  if (!imgEl) return;
  imgEl.src = TITLE_FRAMES[0];
  titleFrame = 0;

  if (titleAnimInterval) clearInterval(titleAnimInterval);
  titleAnimInterval = setInterval(() => {
    titleFrame = (titleFrame + 1) % TITLE_FRAMES.length;
    imgEl.src  = TITLE_FRAMES[titleFrame];
  }, 600); // alterna ogni 600ms
}

function stopTitleAnimation() {
  if (titleAnimInterval) { clearInterval(titleAnimInterval); titleAnimInterval = null; }
}

// ============================================================
//  OVERLAY DISSOLVENZA
//  Elemento fixed centrato, dimensioni identiche al quadrato
//  di gioco. Non si sposta MAI nel DOM — niente glitch.
// ============================================================

const ov = document.createElement('div');
Object.assign(ov.style, {
  position:      'fixed',
  top:           '50%',
  left:          '50%',
  transform:     'translate(-50%, -50%)',
  width:         'min(100vw, 100vh)',
  height:        'min(100vw, 100vh)',
  background:    '#fbd97e',
  zIndex:        '9999',
  opacity:       '0',
  pointerEvents: 'none'
});
document.body.appendChild(ov);

/**
 * dissolve(onMidpoint, onComplete)
 *
 * 1. Fade IN giallo (600ms ease-in)   — copre la schermata corrente
 * 2. Chiama onMidpoint                — swap schermata / carica scena
 * 3. Aspetta che sceneRevealFn sia settata (se loadScene è in waitForReveal)
 * 4. Esegue sceneRevealFn (rende visibile la scena)
 * 5. Fade OUT giallo (500ms ease-out) — rivela la nuova schermata
 * 6. Chiama onComplete
 */
function dissolve(onMidpoint, onComplete) {
  const FADE_IN  = 600;
  const FADE_OUT = 500;

  // Fase 1: fade IN
  ov.style.transition    = `opacity ${FADE_IN}ms ease-in`;
  ov.style.opacity       = '1';
  ov.style.pointerEvents = 'all';

  setTimeout(() => {
    // Fase 2: swap sotto l'overlay giallo
    onMidpoint();

    // Fase 3+4: aspetta che la scena sia pronta, poi rivela e fade OUT
    function tryFadeOut() {
      if (sceneRevealFn === 'waiting') {
        // bg non ancora caricato, riprova tra 30ms
        setTimeout(tryFadeOut, 30);
        return;
      }
      // Esegui reveal se presente
      if (typeof sceneRevealFn === 'function') {
        sceneRevealFn();
        sceneRevealFn = null;
      }
      // Fase 5: fade OUT
      ov.style.transition = `opacity ${FADE_OUT}ms ease-out`;
      ov.style.opacity    = '0';
      setTimeout(() => {
        ov.style.pointerEvents = 'none';
        if (onComplete) onComplete();
      }, FADE_OUT);
    }
    tryFadeOut();

  }, FADE_IN);
}

// ============================================================
//  UTILITY
// ============================================================

function showScreen(id) {
  ['loadscreen', 'titlescreen', 'intro-screen', 'scene-container', 'ending-screen'].forEach(sid => {
    const el = document.getElementById(sid);
    if (el) el.style.display = (sid === id) ? 'flex' : 'none';
  });
}

// ============================================================
//  LOADING SCREEN → TITOLO
//  Il click sulla loading screen sblocca l'audio nei browser
// ============================================================

function enterGame() {
  dissolveBlack(
    () => {
      showScreen('titlescreen');
      startTitleAnimation();
      playSound('assets/Title.mp3', true);
    },
    () => {}
  );
}

// ============================================================
//  TITOLO → INTRO
// ============================================================

function startIntro() {
  stopTitleAnimation();
  fadeTitleAudio(600);

  dissolve(
    () => {
      showScreen('intro-screen');
      currentIntroSlide = 0;
      prepareIntroSlide(0);
    },
    () => {
      startIntroSlideDialog(0);
    }
  );
}

// ============================================================
//  INTRO SLIDES
// ============================================================

function showIntroSlide(index) {
  const slide    = INTRO_SLIDES[index];
  const dialogEl = document.getElementById('intro-dialog');

  if (slide.sound) playSound(slide.sound, false);

  // Prepara struttura testo/bottone
  prepareIntroSlide(index);

  // Ri-triggera slideUp
  dialogEl.style.animation = 'none';
  void dialogEl.offsetWidth;
  dialogEl.style.animation = '';

  startIntroSlideDialog(index);
}

function prepareIntroSlide(index) {
  const slide  = INTRO_SLIDES[index];
  const spkEl  = document.getElementById('intro-speaker');
  const textEl = document.getElementById('intro-text');
  const btnEl  = document.getElementById('intro-btn');

  btnEl.textContent = slide.btn;
  btnEl.classList.remove('visible');
  spkEl.textContent = slide.speaker;

  document.getElementById('intro-image').src = slide.image;

  lockDialogHeight(textEl, btnEl, slide.text);
}

function startIntroSlideDialog(index) {
  const slide  = INTRO_SLIDES[index];
  const textEl = document.getElementById('intro-text');
  const btnEl  = document.getElementById('intro-btn');

  typewriterText(textEl, slide.text, () => {
    btnEl.classList.add('visible');
  });
}

function nextIntroSlide() {
  if (isTyping) { skipTypewriter(); return; }

  document.getElementById('intro-btn').classList.remove('visible');
  currentIntroSlide++;

  if (currentIntroSlide < INTRO_SLIDES.length) {
    showIntroSlide(currentIntroSlide);
  } else {
    dissolve(
      () => {
        showScreen('scene-container');
        loadScene(0, true); // carica sotto l'overlay, rivela al fade-out
      },
      () => {
        // onComplete chiamato dopo il fade-out — la scena è già visibile
      }
    );
  }
}

// ============================================================
//  CARICAMENTO SCENA
// ============================================================

// 'waiting' = bg ancora in caricamento
// function = bg pronto, chiamare per rivelare
// null = nessuna attesa in corso
let sceneRevealFn = null;

function loadScene(index, waitForReveal) {
  currentSceneIndex = index;
  clickedInScene    = [];
  nextSceneCallback = null;
  sceneRevealFn     = waitForReveal ? 'waiting' : null;

  const scene   = SCENES[index];
  const bgEl    = document.getElementById('bg-image');
  const sceneBg = document.getElementById('scene-bg');

  sceneBg.style.opacity = '0';
  document.querySelectorAll('.scene-layer').forEach(el => el.classList.remove('active'));
  document.getElementById('dialog-box').style.display   = 'none';
  document.getElementById('found-banner').style.display = 'none';

  SCENES.forEach(s => {
    s.objects.forEach(obj => {
      const off = document.getElementById(obj.id + '-off');
      const on  = document.getElementById(obj.id + '-on');
      if (off) { off.classList.remove('off', 'spent'); }
      if (on)  { on.classList.add('off'); on.classList.remove('spent'); }
    });
  });

  function onBgLoaded() {
    const layerEl = document.getElementById('scene-' + scene.id);
    if (layerEl) layerEl.classList.add('active');

    if (waitForReveal) {
      // Segnala che il bg è pronto: dissolve() chiamerà questa funzione
      sceneRevealFn = () => { sceneBg.style.opacity = ''; };
    } else {
      sceneBg.style.opacity = '';
    }
  }

  bgEl.onload = null;
  const newSrc = scene.bg;
  if (bgEl.src.endsWith(newSrc) && bgEl.complete && bgEl.naturalWidth > 0) {
    onBgLoaded();
  } else {
    bgEl.onload = onBgLoaded;
    bgEl.src    = newSrc;
  }
}

// ============================================================
//  CLICK ASSET
// ============================================================

function clickAsset(id) {
  if (clickedInScene.includes(id)) return;
  if (isTyping) return;

  clickedInScene.push(id);

  const scene = SCENES[currentSceneIndex];
  const obj   = scene.objects.find(o => o.id === id);
  if (!obj) return;

  if (obj.sound) playSound(obj.sound, false);

  const offEl = document.getElementById(id + '-off');
  const onEl  = document.getElementById(id + '-on');
  if (offEl) { offEl.classList.add('off', 'spent'); }
  if (onEl)  { onEl.classList.remove('off'); onEl.classList.add('spent'); }

  const isLastInScene = scene.objects.every(o => clickedInScene.includes(o.id));

  if (obj.hasAndrea) {
    showDialog(obj.dialog.speaker, obj.dialog.text, true, () => {
      dissolve(
        () => { showEnding(false); },
        () => { startEndingDialog(); }
      );
    });
  } else {
    showDialog(obj.dialog.speaker, obj.dialog.text, isLastInScene, null);
  }
}

// ============================================================
//  DIALOG BOX
// ============================================================

function showDialog(speaker, text, showNextBtn, callback) {
  const box    = document.getElementById('dialog-box');
  const spkEl  = document.getElementById('dialog-speaker');
  const textEl = document.getElementById('dialog-text');
  const btnEl  = document.getElementById('next-scene-btn');

  btnEl.textContent = (currentSceneIndex === 2 && callback) ? 'Festeggia ▶' : 'Continua a cercare ▶';
  spkEl.textContent = speaker;
  btnEl.classList.remove('visible');

  lockDialogHeight(textEl, btnEl, text);

  box.style.animation = 'none';
  box.style.display   = 'none';
  void box.offsetWidth;
  box.style.animation = '';
  box.style.display   = 'flex';

  nextSceneCallback = callback || null;

  typewriterText(textEl, text, () => {
    if (showNextBtn) btnEl.classList.add('visible');
  });
}

// ============================================================
//  LOCK ALTEZZA DIALOG
// ============================================================

function lockDialogHeight(textEl, btnEl, fullText) {
  const box         = document.getElementById('dialog-box');
  const introDialog = document.getElementById('intro-dialog');
  const targetBox   = (textEl.id === 'intro-text') ? introDialog : box;

  const wasHidden = targetBox && targetBox.style.display === 'none';
  if (wasHidden) {
    targetBox.style.visibility = 'hidden';
    targetBox.style.display    = 'flex';
  }

  textEl.style.height = '';
  textEl.textContent  = fullText;
  const savedBtn = btnEl.classList.contains('visible');
  btnEl.classList.add('visible');

  const h = textEl.offsetHeight;

  textEl.textContent  = '';
  textEl.style.height = h + 'px';
  if (!savedBtn) btnEl.classList.remove('visible');

  if (wasHidden) {
    targetBox.style.display    = 'none';
    targetBox.style.visibility = '';
  }
}

// ============================================================
//  TYPEWRITER
// ============================================================

function typewriterText(el, text, onDone) {
  if (typewriterTimeout) clearTimeout(typewriterTimeout);
  isTyping       = true;
  el.classList.add('typing');
  el.textContent = '';
  el._fullText   = text;
  el._onDone     = onDone;

  const chars = text.split('');
  let i = 0;

  function typeNext() {
    if (i < chars.length) {
      el.textContent += chars[i];
      i++;
      const ch    = chars[i - 1];
      const delay = (ch === '.' || ch === '!' || ch === '?' || ch === ',') ? 120 : 30;
      typewriterTimeout = setTimeout(typeNext, delay);
    } else {
      finishTyping(el);
    }
  }
  typeNext();
}

function finishTyping(el) {
  if (typewriterTimeout) clearTimeout(typewriterTimeout);
  isTyping = false;
  el.classList.remove('typing');
  const cb     = el._onDone;
  el._fullText = null;
  el._onDone   = null;
  if (cb) cb();
}

function skipTypewriter() {
  ['dialog-text', 'intro-text', 'ending-text'].forEach(id => {
    const el = document.getElementById(id);
    if (el && el._fullText) { el.textContent = el._fullText; finishTyping(el); }
  });
}

// ============================================================
//  PROSSIMA STANZA
// ============================================================

function goNextScene() {
  if (isTyping) { skipTypewriter(); return; }

  if (nextSceneCallback) {
    const cb = nextSceneCallback;
    nextSceneCallback = null;
    cb();
    return;
  }

  document.getElementById('dialog-box').style.display = 'none';
  document.getElementById('next-scene-btn').classList.remove('visible');

  const nextIndex = currentSceneIndex + 1;
  if (nextIndex < SCENES.length) {
    // Dissolvenza nera tra stanza 1→2 e 2→3
    dissolveBlack(
      () => { loadScene(nextIndex, true); },
      () => { /* scena rivelata dal dissolve */ }
    );
  }
}

// Come dissolve() ma con overlay nero invece di giallo
function dissolveBlack(onMidpoint, onComplete) {
  const FADE_IN  = 400;
  const FADE_OUT = 400;

  const saved = ov.style.background;
  ov.style.background    = '#000';
  ov.style.transition    = `opacity ${FADE_IN}ms ease-in`;
  ov.style.opacity       = '1';
  ov.style.pointerEvents = 'all';

  setTimeout(() => {
    onMidpoint();

    function tryFadeOut() {
      if (sceneRevealFn === 'waiting') { setTimeout(tryFadeOut, 30); return; }
      if (typeof sceneRevealFn === 'function') { sceneRevealFn(); sceneRevealFn = null; }
      ov.style.transition = `opacity ${FADE_OUT}ms ease-out`;
      ov.style.opacity    = '0';
      setTimeout(() => {
        ov.style.pointerEvents = 'none';
        ov.style.background    = saved;
        if (onComplete) onComplete();
      }, FADE_OUT);
    }
    tryFadeOut();
  }, FADE_IN);
}

// ============================================================
//  ENDING
// ============================================================

const AUGURI = 'Dai Ferrario non fare quella faccia, fai almeno finta di divertirti un pochino, mi sono tanto impegnata per farti questa piccola festa. Tanti auguri a te, tanti auguri a te. Tanti auguri Ferrarioooo, tanti auguri a te! Esprimi un desiderio...';

function showEnding(startDialog) {
  showScreen('ending-screen');
  playSound('assets/Finale.mp3', false);

  // Prepara altezza dialog ma non avviare typewriter ancora
  const textEl   = document.getElementById('ending-text');
  const dialogEl = document.getElementById('ending-dialog');
  const btnEl    = document.getElementById('restart-btn');

  btnEl.style.display = 'none';
  textEl.style.height = '';

  // Misura altezza
  dialogEl.style.animation  = 'none';
  dialogEl.style.display    = 'flex';
  dialogEl.style.visibility = 'hidden';
  textEl.textContent = AUGURI;
  const h = textEl.offsetHeight;
  textEl.textContent  = '';
  textEl.style.height = h + 'px';
  dialogEl.style.visibility = '';
  dialogEl.style.display    = 'none';

  if (startDialog !== false) startEndingDialog();
}

function startEndingDialog() {
  const textEl   = document.getElementById('ending-text');
  const dialogEl = document.getElementById('ending-dialog');
  const btnEl    = document.getElementById('restart-btn');

  // Re-triggera slideUp
  dialogEl.style.animation = 'none';
  dialogEl.style.display   = 'none';
  void dialogEl.offsetWidth;
  dialogEl.style.animation = '';
  dialogEl.style.display   = 'flex';

  typewriterText(textEl, AUGURI, () => {
    setTimeout(() => {
      dialogEl.style.transition = 'opacity 0.5s ease';
      dialogEl.style.opacity    = '0';
      setTimeout(() => {
        dialogEl.style.display = 'none';
        btnEl.style.display    = 'block';
      }, 500);
    }, 2500);
  });
}

// ============================================================
//  RESTART
// ============================================================

function restartGame() {
  dissolve(
    () => {
      if (typewriterTimeout) clearTimeout(typewriterTimeout);
      isTyping          = false;
      currentSceneIndex = 0;
      clickedInScene    = [];
      nextSceneCallback = null;

      // Nasconde subito tutto il contenuto del finale sotto l'overlay
      const dialogEl = document.getElementById('ending-dialog');
      dialogEl.style.opacity    = '';
      dialogEl.style.transition = '';
      dialogEl.style.display    = 'none';
      document.getElementById('ending-text').style.height  = '';
      document.getElementById('restart-btn').style.display = 'none';
      document.getElementById('ending-image').style.opacity = '0';

      if (currentAudio) { currentAudio.pause(); currentAudio = null; }

      // Switcha subito schermata — l'overlay giallo copre tutto
      showScreen('loadscreen');
    },
    () => {
      // Ripristina opacity dell'immagine finale per la prossima volta
      document.getElementById('ending-image').style.opacity = '';
      showScreen('loadscreen');
    }
  );
}

// ============================================================
//  AVVIO — mostra loading screen
// ============================================================
showScreen('loadscreen');
