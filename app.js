document.addEventListener('DOMContentLoaded', () => {
  initScrollProgress();
  initMosaicSimulator();
  initThreeLevelWalk();
  initTlbSimulator();
  initKernelMap();
  initKallocSimulator();
  initFatSimulator();
  initSchedulerSimulator();
  initQuiz();
});

/* =========================================================
   0. SCROLL PROGRESS & ACTIVE NAV
   ========================================================= */
function initScrollProgress() {
  const fill = document.getElementById('progressFill');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const sections = navLinks
    .map(link => document.getElementById(link.dataset.section))
    .filter(Boolean);

  function onScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const pct = max > 0 ? (doc.scrollTop / max) * 100 : 0;
    fill.style.width = `${Math.min(100, Math.max(0, pct))}%`;

    let currentId = sections[0]?.id;
    const offset = window.scrollY + 140;
    for (const sec of sections) {
      if (sec.offsetTop <= offset) currentId = sec.id;
    }
    navLinks.forEach(l => {
      l.classList.toggle('active', l.dataset.section === currentId);
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* =========================================================
   1. MOSAIC SIMULATOR (LA ILUSIÓN VS. LA REALIDAD)
   ========================================================= */
function initMosaicSimulator() {
  const virtStack = document.getElementById('virtStack');
  const physGrid = document.getElementById('physGrid');
  const svg = document.getElementById('mosaicSvg');
  const virtTitle = document.getElementById('virtTitle');
  const mmuStatus = document.getElementById('mmuStatus');
  const feedback = document.getElementById('mosaicFeedback');
  const btnProcA = document.getElementById('btnProcA');
  const btnProcB = document.getElementById('btnProcB');
  const btnShuffle = document.getElementById('btnShuffleRam');
  const btnIllegal = document.getElementById('btnTryIllegal');

  const vPagesTemplate = [
    { idx: 0, name: 'Código (Text)', addr: '0x0000 – 0x0FFF', tag: 'R-X', cls: 'tag-code' },
    { idx: 1, name: 'Datos Globales', addr: '0x1000 – 0x1FFF', tag: 'RW-', cls: 'tag-data' },
    { idx: 2, name: 'Heap (malloc)', addr: '0x2000 – 0x2FFF', tag: 'RW-', cls: 'tag-heap' },
    { idx: 3, name: 'Stack (Pila)', addr: '0x3000 – 0x3FFF', tag: 'RW-', cls: 'tag-stack' },
  ];

  // 12 physical frames
  let ramFrames = [
    { id: 0, owner: 'K', label: 'Kernel xv6' },
    { id: 1, owner: 'A', vIdx: 2, label: 'Proc A · Heap' },
    { id: 2, owner: 'B', vIdx: 0, label: 'Proc B · Código' },
    { id: 3, owner: 'A', vIdx: 0, label: 'Proc A · Código' },
    { id: 4, owner: 'free', label: 'Libre (4 KB)' },
    { id: 5, owner: 'B', vIdx: 3, label: 'Proc B · Stack' },
    { id: 6, owner: 'K', label: 'Kernel xv6' },
    { id: 7, owner: 'A', vIdx: 3, label: 'Proc A · Stack' },
    { id: 8, owner: 'B', vIdx: 1, label: 'Proc B · Datos' },
    { id: 9, owner: 'free', label: 'Libre (4 KB)' },
    { id: 10, owner: 'A', vIdx: 1, label: 'Proc A · Datos' },
    { id: 11, owner: 'B', vIdx: 2, label: 'Proc B · Heap' },
  ];

  let activeProc = 'A';
  let selectedVIdx = 0;

  function render() {
    virtTitle.textContent =
      activeProc === 'A'
        ? 'Espacio Virtual · Proceso A (Shell)'
        : 'Espacio Virtual · Proceso B (Editor)';

    virtStack.innerHTML = '';
    vPagesTemplate.forEach(vp => {
      const btn = document.createElement('button');
      btn.className = `vpage-btn ${selectedVIdx === vp.idx ? 'selected' : ''}`;
      btn.dataset.vidx = vp.idx;
      btn.innerHTML = `
        <div>
          <span class="vpage-title">Pág. ${vp.idx} · ${vp.name}</span>
          <span class="vpage-addr">${vp.addr}</span>
        </div>
        <span class="vpage-tag ${vp.cls}">${vp.tag}</span>
      `;
      btn.addEventListener('click', () => {
        selectedVIdx = vp.idx;
        render();
      });
      virtStack.appendChild(btn);
    });

    const targetFrame = ramFrames.find(
      f => f.owner === activeProc && f.vIdx === selectedVIdx
    );

    physGrid.innerHTML = '';
    ramFrames.forEach(frame => {
      const div = document.createElement('div');
      const isMatch = targetFrame && frame.id === targetFrame.id;
      div.className = `ram-frame owner-${frame.owner} ${isMatch ? 'highlighted' : ''}`;
      div.dataset.fid = frame.id;
      div.innerHTML = `
        <span class="ram-frame-id">Frame #${frame.id}</span>
        <span class="ram-frame-owner">${frame.label}</span>
      `;
      physGrid.appendChild(div);
    });

    if (targetFrame) {
      mmuStatus.textContent = `Pág. ${selectedVIdx} → Frame #${targetFrame.id}`;
      feedback.className = 'callout-bar';
      feedback.innerHTML = `🔗 <strong>Traducción activa:</strong> El <strong>Proceso ${activeProc}</strong> pide su <code>Página ${selectedVIdx}</code> (cree que es lineal y privada), y la MMU la traduce en secreto al <strong>Frame físico #${targetFrame.id}</strong>.`;
    }

    requestAnimationFrame(() => drawConnector(selectedVIdx, targetFrame?.id));
  }

  function drawConnector(vIdx, fId) {
    svg.innerHTML = '';
    if (fId === undefined) return;
    const vEl = virtStack.querySelector(`[data-vidx="${vIdx}"]`);
    const fEl = physGrid.querySelector(`[data-fid="${fId}"]`);
    if (!vEl || !fEl) return;

    const svgRect = svg.getBoundingClientRect();
    if (svgRect.width < 10) return;

    const vRect = vEl.getBoundingClientRect();
    const fRect = fEl.getBoundingClientRect();

    const x1 = vRect.right - svgRect.left;
    const y1 = vRect.top + vRect.height / 2 - svgRect.top;
    const x2 = fRect.left - svgRect.left;
    const y2 = fRect.top + fRect.height / 2 - svgRect.top;

    const cx1 = x1 + (x2 - x1) * 0.45;
    const cx2 = x2 - (x2 - x1) * 0.45;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', activeProc === 'A' ? '#0f8b8d' : '#e76f51');
    path.setAttribute('stroke-width', '3');
    path.setAttribute('stroke-dasharray', '6 4');
    svg.appendChild(path);

    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', x2);
    dot.setAttribute('cy', y2);
    dot.setAttribute('r', '5');
    dot.setAttribute('fill', activeProc === 'A' ? '#0f8b8d' : '#e76f51');
    svg.appendChild(dot);
  }

  btnProcA.addEventListener('click', () => {
    activeProc = 'A';
    btnProcA.classList.add('active');
    btnProcB.classList.remove('active');
    render();
  });

  btnProcB.addEventListener('click', () => {
    activeProc = 'B';
    btnProcB.classList.add('active');
    btnProcA.classList.remove('active');
    render();
  });

  btnShuffle.addEventListener('click', () => {
    // Shuffle contents of non-kernel frames while preserving IDs
    const movableIndices = ramFrames
      .map((f, i) => (f.owner !== 'K' ? i : -1))
      .filter(i => i !== -1);
    const payloads = movableIndices.map(i => {
      const { owner, vIdx, label } = ramFrames[i];
      return { owner, vIdx, label };
    });
    for (let i = payloads.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [payloads[i], payloads[j]] = [payloads[j], payloads[i]];
    }
    movableIndices.forEach((frameIdx, k) => {
      ramFrames[frameIdx] = { id: ramFrames[frameIdx].id, ...payloads[k] };
    });
    render();
    feedback.className = 'callout-bar success';
    feedback.innerHTML = `✨ <strong>¡Transparencia en acción!</strong> Mezclamos todos los frames en la RAM física, pero el <strong>Proceso ${activeProc}</strong> ni se enteró: su espacio virtual sigue igual de ordenado.`;
  });

  btnIllegal.addEventListener('click', () => {
    const otherOwner = activeProc === 'A' ? 'B' : 'A';
    const foreign = ramFrames.find(f => f.owner === otherOwner);
    if (!foreign) return;
    const fEl = physGrid.querySelector(`[data-fid="${foreign.id}"]`);
    if (fEl) {
      fEl.classList.remove('blocked');
      void fEl.offsetWidth;
      fEl.classList.add('blocked');
      setTimeout(() => fEl.classList.remove('blocked'), 1400);
    }
    mmuStatus.textContent = '🛡️ ¡Bloqueado por MMU!';
    feedback.className = 'callout-bar error';
    feedback.innerHTML = `🛡️ <strong>Protección activada:</strong> El Proceso ${activeProc} intentó tocar el <strong>Frame #${foreign.id}</strong> (del Proceso ${otherOwner}), pero ese frame ni siquiera existe en su Tabla de Páginas. La CPU lanza una excepción y protege al sistema.`;
  });

  window.addEventListener('resize', () => {
    const targetFrame = ramFrames.find(
      f => f.owner === activeProc && f.vIdx === selectedVIdx
    );
    drawConnector(selectedVIdx, targetFrame?.id);
  });

  render();
}

/* =========================================================
   2. 3-LEVEL PAGE TABLE WALK (XV6 RISC-V)
   ========================================================= */
function initThreeLevelWalk() {
  const selL2 = document.getElementById('selL2');
  const selL1 = document.getElementById('selL1');
  const selL0 = document.getElementById('selL0');
  const inpOffset = document.getElementById('inpOffset');
  const selOp = document.getElementById('selOp');
  const writeInputRow = document.getElementById('writeInputRow');
  const inpWriteVal = document.getElementById('inpWriteVal');

  const vaHexDisplay = document.getElementById('vaHexDisplay');
  const bitsL2El = document.getElementById('bitsL2');
  const bitsL1El = document.getElementById('bitsL1');
  const bitsL0El = document.getElementById('bitsL0');
  const bitsOffEl = document.getElementById('bitsOff');
  const decL2El = document.getElementById('decL2');
  const decL1El = document.getElementById('decL1');
  const decL0El = document.getElementById('decL0');
  const decOffEl = document.getElementById('decOff');
  const bitGroupL2 = document.getElementById('bitGroupL2');
  const bitGroupL1 = document.getElementById('bitGroupL1');
  const bitGroupL0 = document.getElementById('bitGroupL0');
  const bitGroupOff = document.getElementById('bitGroupOff');

  const miniL2 = document.getElementById('miniL2');
  const miniL1 = document.getElementById('miniL1');
  const miniL0 = document.getElementById('miniL0');
  const walkLog = document.getElementById('walkLog');

  const nodeSatp = document.getElementById('nodeSatp');
  const nodeL2 = document.getElementById('nodeL2');
  const nodeL1 = document.getElementById('nodeL1');
  const nodeL0 = document.getElementById('nodeL0');
  const nodePhys = document.getElementById('nodePhys');
  const physResultTitle = document.getElementById('physResultTitle');
  const physFormula = document.getElementById('physFormula');

  const ramAccessPanel = document.getElementById('ramAccessPanel');
  const ramFrameTitle = document.getElementById('ramFrameTitle');
  const ramSlotsGrid = document.getElementById('ramSlotsGrid');
  const cpuResultPill = document.getElementById('cpuResultPill');

  const arrows = [
    document.getElementById('arr1'),
    document.getElementById('arr2'),
    document.getElementById('arr3'),
    document.getElementById('arr4'),
  ];

  const flagButtons = Array.from(document.querySelectorAll('#flagToggles .flag-btn'));
  const presetChips = Array.from(document.querySelectorAll('.chip[data-preset]'));
  const btnRun = document.getElementById('btnRunWalk');
  const btnStep = document.getElementById('btnStepWalk');

  // Address state (supports full 9+9+9+12 bits via interactive bit flipping!)
  let addrState = { l2: 0, l1: 0, l0: 0, off: 128 };
  // Editable flags for the selected leaf PTE
  let leafFlags = { V: true, R: true, W: false, X: true, U: true };
  let currentStep = 0; // 0=idle, 1=satp+L2, 2=L1, 3=L0, 4=result+RAM
  let autoTimer = null;

  const l2Table = [
    { idx: 0, valid: true, target: 'PPN→L1-A (V=1)' },
    { idx: 1, valid: true, target: 'PPN→L1-B (V=1)' },
    { idx: 2, valid: false, target: '— (V=0)' },
  ];

  const l1Table = [
    { idx: 0, valid: true, target: 'PPN→L0-A (V=1)' },
    { idx: 1, valid: true, target: 'PPN→L0-B (V=1)' },
    { idx: 2, valid: false, target: '— (V=0)' },
  ];

  const l0Frames = {
    0: { frame: 14, label: 'Frame #14', desc: 'Código del proceso (Instrucciones)' },
    1: { frame: 29, label: 'Frame #29', desc: 'Heap del proceso (Variables dinámicas)' },
    2: { frame: null, label: '— (V=0)', desc: 'Página no mapeada' },
  };

  // Simulated data stored inside the physical RAM frames (mutable on Write!)
  const physicalRamData = {
    14: {
      0: 'MOV r1, 10',
      64: 'ADD r1, r2',
      128: 'CALL printf',
      256: 'SUB r1, 1',
      512: 'RET',
    },
    29: {
      0: 'user="Ana"',
      64: 'edad=21',
      128: 'saldo=1500',
      256: 'nota=9',
      512: 'puntos=42',
    },
  };

  function toggleWriteRow() {
    writeInputRow.style.display = selOp.value === 'W' ? 'flex' : 'none';
  }

  function syncFlagButtons() {
    flagButtons.forEach(btn => {
      const f = btn.dataset.flag;
      btn.classList.toggle('on', Boolean(leafFlags[f]));
    });
  }

  function syncSelectWithState(selectEl, val) {
    const str = String(val);
    let opt = Array.from(selectEl.options).find(o => o.value === str);
    if (!opt) {
      // Remove previous dynamic option if any
      Array.from(selectEl.options)
        .filter(o => o.dataset.dynamic === '1')
        .forEach(o => o.remove());
      opt = document.createElement('option');
      opt.value = str;
      opt.textContent = selectEl === inpOffset ? `+${str} (custom)` : `${str} (custom · V=0)`;
      opt.dataset.dynamic = '1';
      selectEl.appendChild(opt);
    }
    selectEl.value = str;
  }

  function renderBitGroup(container, value, numBits, fieldName) {
    container.innerHTML = '';
    for (let b = numBits - 1; b >= 0; b--) {
      const isOne = ((value >> b) & 1) === 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bit-btn ${isOne ? 'is-one' : ''}`;
      btn.textContent = isOne ? '1' : '0';
      btn.title = `Clic para cambiar el bit ${b} de ${fieldName.toUpperCase()}`;
      btn.addEventListener('click', () => {
        addrState[fieldName] ^= 1 << b;
        if (fieldName === 'l0') {
          if (addrState.l0 === 0) leafFlags = { V: true, R: true, W: false, X: true, U: true };
          else if (addrState.l0 === 1) leafFlags = { V: true, R: true, W: true, X: false, U: true };
          else leafFlags = { V: false, R: false, W: false, X: false, U: false };
          syncFlagButtons();
        }
        syncSelectWithState(selL2, addrState.l2);
        syncSelectWithState(selL1, addrState.l1);
        syncSelectWithState(selL0, addrState.l0);
        syncSelectWithState(inpOffset, addrState.off);
        resetVisuals();
      });
      container.appendChild(btn);
    }
  }

  function renderBitSlicer() {
    renderBitGroup(bitsL2El, addrState.l2, 9, 'l2');
    renderBitGroup(bitsL1El, addrState.l1, 9, 'l1');
    renderBitGroup(bitsL0El, addrState.l0, 9, 'l0');
    renderBitGroup(bitsOffEl, addrState.off, 12, 'off');

    decL2El.textContent = `= ${addrState.l2}`;
    decL1El.textContent = `= ${addrState.l1}`;
    decL0El.textContent = `= ${addrState.l0}`;
    decOffEl.textContent = `= ${addrState.off}`;

    // Build 39-bit virtual address in hex using BigInt
    const va =
      (BigInt(addrState.l2) << 30n) |
      (BigInt(addrState.l1) << 21n) |
      (BigInt(addrState.l0) << 12n) |
      BigInt(addrState.off);
    vaHexDisplay.textContent = '0x' + va.toString(16).toUpperCase().padStart(10, '0');
  }

  function renderTables() {
    const i2 = addrState.l2;
    const i1 = addrState.l1;
    const i0 = addrState.l0;

    const l2Rows = [...l2Table];
    if (i2 > 2) l2Rows.push({ idx: i2, valid: false, target: '— (V=0)' });
    miniL2.innerHTML =
      l2Rows
        .map(
          r => `<div class="mini-row" data-l2="${r.idx}"><span>[${r.idx}]</span><span>${r.target}</span></div>`
        )
        .join('') +
      `<div class="mini-row ellipsis-row">⋮ … hasta [511]</div>`;

    const l1Rows = [...l1Table];
    if (i1 > 2) l1Rows.push({ idx: i1, valid: false, target: '— (V=0)' });
    miniL1.innerHTML =
      l1Rows
        .map(
          r => `<div class="mini-row" data-l1="${r.idx}"><span>[${r.idx}]</span><span>${r.target}</span></div>`
        )
        .join('') +
      `<div class="mini-row ellipsis-row">⋮ … hasta [511]</div>`;

    const flagsStr = ['V', 'R', 'W', 'X', 'U'].filter(k => leafFlags[k]).join('') || '---';
    const l0Indices = [0, 1, 2];
    if (i0 > 2) l0Indices.push(i0);
    miniL0.innerHTML =
      l0Indices
        .map(idx => {
          const info = l0Frames[idx] || { frame: null, label: '— (V=0)' };
          const right =
            idx === i0
              ? leafFlags.V && info.frame !== null
                ? `${info.label} (${flagsStr})`
                : 'V=0 (Vacía)'
              : info.label;
          return `<div class="mini-row" data-l0="${idx}"><span>[${idx}]</span><span>${right}</span></div>`;
        })
        .join('') +
      `<div class="mini-row ellipsis-row">⋮ … hasta [511]</div>`;
  }

  function renderRamPanel(frameNum, highlightOffset = null, mode = 'idle') {
    ramAccessPanel.classList.remove('ram-ok', 'ram-blocked');
    cpuResultPill.className = 'cpu-result-pill';

    if (mode === 'blocked') {
      ramAccessPanel.classList.add('ram-blocked');
      ramFrameTitle.textContent = 'Acceso detenido antes de llegar a la RAM física';
      cpuResultPill.classList.add('err');
      cpuResultPill.textContent = '🛡️ CPU: Excepción (Page Fault)';
      ramSlotsGrid.innerHTML = `<div class="ram-slot-item" style="grid-column: 1 / -1; text-align:center; color:#991b1b; border-color:#fecaca;">La MMU bloqueó la operación. Ningún byte de la RAM física fue leído ni modificado.</div>`;
      return;
    }

    const frameData = frameNum ? physicalRamData[frameNum] : null;
    if (!frameData) {
      ramFrameTitle.textContent = 'Sin frame físico asociado (V=0)';
      cpuResultPill.textContent = 'CPU: esperando traducción...';
      ramSlotsGrid.innerHTML = `<div class="ram-slot-item" style="grid-column: 1 / -1; text-align:center; color:#64748b;">Esta entrada no apunta a ningún frame en RAM.</div>`;
      return;
    }

    const frameMeta = Object.values(l0Frames).find(f => f.frame === frameNum);
    ramFrameTitle.textContent = `RAM Física · Frame #${frameNum} — ${frameMeta ? frameMeta.desc : ''}`;

    const entries = Object.entries(frameData);
    if (highlightOffset !== null && !(highlightOffset in frameData)) {
      entries.push([String(highlightOffset), frameData[highlightOffset] || `byte(0x${(highlightOffset & 0xff).toString(16).toUpperCase().padStart(2, '0')})`]);
    }

    ramSlotsGrid.innerHTML = entries
      .map(([offKey, val]) => {
        const isTarget = highlightOffset !== null && Number(offKey) === Number(highlightOffset);
        const cls = isTarget ? (mode === 'write' ? 'ram-written' : 'ram-hit') : '';
        return `
          <div class="ram-slot-item ${cls}">
            <span class="ram-slot-off">Offset +${offKey}</span>
            <span class="ram-slot-val">${val}</span>
          </div>
        `;
      })
      .join('');

    const displayVal =
      highlightOffset !== null
        ? frameData[highlightOffset] || `byte(0x${(highlightOffset & 0xff).toString(16).toUpperCase().padStart(2, '0')})`
        : '';

    if (mode === 'read') {
      ramAccessPanel.classList.add('ram-ok');
      cpuResultPill.classList.add('ok');
      cpuResultPill.textContent = `📖 CPU leyó: ${displayVal}`;
    } else if (mode === 'exec') {
      ramAccessPanel.classList.add('ram-ok');
      cpuResultPill.classList.add('ok');
      cpuResultPill.textContent = `⚙️ CPU ejecutó: ${displayVal}`;
    } else if (mode === 'write') {
      ramAccessPanel.classList.add('ram-ok');
      cpuResultPill.classList.add('ok');
      cpuResultPill.textContent = `✏️ CPU escribió: ${displayVal}`;
    } else {
      cpuResultPill.textContent = 'CPU: esperando traducción...';
    }
  }

  function clearBitHighlights() {
    [bitGroupL2, bitGroupL1, bitGroupL0, bitGroupOff].forEach(g =>
      g.classList.remove('active-step')
    );
  }

  function resetVisuals() {
    clearInterval(autoTimer);
    autoTimer = null;
    currentStep = 0;
    [nodeSatp, nodeL2, nodeL1, nodeL0, nodePhys].forEach(n =>
      n.classList.remove('lit', 'fault', 'ok-final')
    );
    arrows.forEach(a => a.classList.remove('lit'));
    document.querySelectorAll('.addr-part').forEach(p => p.classList.remove('active-step'));
    clearBitHighlights();
    physResultTitle.textContent = 'Esperando...';
    physFormula.innerHTML = `<span class="pill-frame">Frame ?</span> + <span class="pill-off">Offset +${addrState.off}</span>`;
    renderBitSlicer();
    renderTables();
    const previewFrame = l0Frames[addrState.l0]?.frame;
    renderRamPanel(previewFrame, null, 'idle');
  }

  function advanceStep() {
    const i2 = addrState.l2;
    const i1 = addrState.l1;
    const i0 = addrState.l0;
    const off = addrState.off;
    const op = selOp.value;

    document.querySelectorAll('.addr-part').forEach(p => p.classList.remove('active-step'));
    clearBitHighlights();

    if (currentStep === 0) {
      // Step 1: satp -> L2
      currentStep = 1;
      nodeSatp.classList.add('lit');
      arrows[0].classList.add('lit');
      nodeL2.classList.add('lit');
      document.getElementById('partL2').classList.add('active-step');
      bitGroupL2.classList.add('active-step');

      const row = miniL2.querySelector(`[data-l2="${i2}"]`);
      const entry = l2Table[i2];
      if (!entry || !entry.valid) {
        row?.classList.add('fault-row');
        nodeL2.classList.add('fault');
        renderRamPanel(null, null, 'blocked');
        walkLog.className = 'callout-bar error';
        walkLog.innerHTML = `💥 <strong>Page Fault en Nivel 2:</strong> Los 9 bits de L2 valen <code>${i2}</code>. La MMU leyó <code>L2[${i2}]</code> y vio <code>V = 0</code> (no existe sub-tabla L1).`;
        stopAuto();
        currentStep = 4;
        return;
      }
      row?.classList.add('active-row');
      walkLog.className = 'callout-bar';
      walkLog.innerHTML = `1️⃣ <strong>Lectura en Tabla L2:</strong> Los primeros 9 bits dan el índice <code>${i2}</code>. La MMU lee <code>L2[${i2}]</code>, ve <code>V=1</code> y saca la dirección de <strong>${entry.target}</strong>.`;
    } else if (currentStep === 1) {
      // Step 2: L1
      currentStep = 2;
      arrows[1].classList.add('lit');
      nodeL1.classList.add('lit');
      document.getElementById('partL1').classList.add('active-step');
      bitGroupL1.classList.add('active-step');

      const row = miniL1.querySelector(`[data-l1="${i1}"]`);
      const entry = l1Table[i1];
      if (!entry || !entry.valid) {
        row?.classList.add('fault-row');
        nodeL1.classList.add('fault');
        renderRamPanel(null, null, 'blocked');
        walkLog.className = 'callout-bar error';
        walkLog.innerHTML = `💥 <strong>Page Fault en Nivel 1:</strong> Los 9 bits de L1 valen <code>${i1}</code>. La entrada <code>L1[${i1}]</code> tiene <code>V = 0</code>.`;
        stopAuto();
        currentStep = 4;
        return;
      }
      row?.classList.add('active-row');
      walkLog.className = 'callout-bar';
      walkLog.innerHTML = `2️⃣ <strong>Lectura en Tabla L1:</strong> Los siguientes 9 bits dan el índice <code>${i1}</code>. La MMU lee <code>L1[${i1}]</code> y salta a <strong>${entry.target}</strong>.`;
    } else if (currentStep === 2) {
      // Step 3: L0 + Flags check
      currentStep = 3;
      arrows[2].classList.add('lit');
      nodeL0.classList.add('lit');
      document.getElementById('partL0').classList.add('active-step');
      bitGroupL0.classList.add('active-step');

      const row = miniL0.querySelector(`[data-l0="${i0}"]`);
      const leafInfo = l0Frames[i0] || { frame: null };

      if (!leafFlags.V || leafInfo.frame === null) {
        row?.classList.add('fault-row');
        nodeL0.classList.add('fault');
        renderRamPanel(null, null, 'blocked');
        walkLog.className = 'callout-bar error';
        walkLog.innerHTML = `💥 <strong>Page Fault en Nivel 0:</strong> Los 9 bits de L0 dan <code>${i0}</code>, pero la PTE <code>L0[${i0}]</code> tiene <code>V = 0</code> (página no mapeada).`;
        stopAuto();
        currentStep = 4;
        return;
      }

      if (!leafFlags.U) {
        row?.classList.add('fault-row');
        nodeL0.classList.add('fault');
        renderRamPanel(null, null, 'blocked');
        walkLog.className = 'callout-bar error';
        walkLog.innerHTML = `🛡️ <strong>Error de privilegio (U = 0):</strong> Esta página pertenece solo al <strong>Kernel</strong>. Un proceso de usuario no puede acceder a ella.`;
        stopAuto();
        currentStep = 4;
        return;
      }

      if (!leafFlags[op]) {
        const opNames = { R: 'leer (R=0)', W: 'escribir (W=0)', X: 'ejecutar (X=0)' };
        row?.classList.add('fault-row');
        nodeL0.classList.add('fault');
        renderRamPanel(null, null, 'blocked');
        walkLog.className = 'callout-bar error';
        walkLog.innerHTML = `🚫 <strong>Page Fault por permisos:</strong> La MMU leyó los flags de <code>L0[${i0}]</code> y bloqueó el intento de <strong>${opNames[op]}</strong> antes de tocar la RAM.`;
        stopAuto();
        currentStep = 4;
        return;
      }

      row?.classList.add('active-row');
      walkLog.className = 'callout-bar';
      walkLog.innerHTML = `3️⃣ <strong>Lectura en Tabla L0 (Hoja):</strong> Los 9 bits de L0 dan <code>${i0}</code>. ¡PTE válida y permisos OK! Sacamos el <strong>PPN = Frame #${leafInfo.frame}</strong>.`;
    } else if (currentStep === 3) {
      // Step 4: Combine with Offset & Execute operation in Physical RAM
      currentStep = 4;
      const leafInfo = l0Frames[i0];
      const frameNum = leafInfo.frame;
      arrows[3].classList.add('lit');
      nodePhys.classList.add('ok-final');
      document.getElementById('partOff').classList.add('active-step');
      bitGroupOff.classList.add('active-step');
      physResultTitle.textContent = '¡Acceso a RAM exitoso!';
      physFormula.innerHTML = `<span class="pill-frame">Frame #${frameNum}</span> + <span class="pill-off">Offset +${off}</span>`;

      if (op === 'W') {
        const rawVal = inpWriteVal.value.trim() || '999';
        physicalRamData[frameNum][off] = rawVal;
        renderRamPanel(frameNum, off, 'write');
        walkLog.className = 'callout-bar success';
        walkLog.innerHTML = `✅ <strong>¡Escritura completada en RAM física!</strong> Se pegó el <strong>Frame #${frameNum}</strong> con los últimos 12 bits (<strong>Offset +${off}</strong>) y se guardó <code>${rawVal}</code>.`;
      } else if (op === 'X') {
        const instr = physicalRamData[frameNum][off] || `NOP (byte +${off})`;
        renderRamPanel(frameNum, off, 'exec');
        walkLog.className = 'callout-bar success';
        walkLog.innerHTML = `✅ <strong>¡Instrucción traída de RAM!</strong> Con el <strong>Frame #${frameNum}</strong> + los últimos 12 bits (<strong>+${off}</strong>), la CPU ejecutó <code>${instr}</code>.`;
      } else {
        const val = physicalRamData[frameNum][off] || `byte(0x${(off & 0xff).toString(16).toUpperCase().padStart(2, '0')})`;
        renderRamPanel(frameNum, off, 'read');
        walkLog.className = 'callout-bar success';
        walkLog.innerHTML = `✅ <strong>¡Lectura completada desde RAM física!</strong> Con el <strong>Frame #${frameNum}</strong> + los últimos 12 bits (<strong>Offset +${off}</strong>), la CPU leyó <code>${val}</code>.`;
      }
      stopAuto();
    } else {
      resetVisuals();
      advanceStep();
    }
  }

  function stopAuto() {
    clearInterval(autoTimer);
    autoTimer = null;
  }

  btnRun.addEventListener('click', () => {
    resetVisuals();
    advanceStep();
    autoTimer = setInterval(() => {
      if (currentStep >= 4) {
        stopAuto();
      } else {
        advanceStep();
      }
    }, 850);
  });

  btnStep.addEventListener('click', () => {
    stopAuto();
    if (currentStep >= 4) resetVisuals();
    advanceStep();
  });

  flagButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.flag;
      leafFlags[f] = !leafFlags[f];
      syncFlagButtons();
      resetVisuals();
    });
  });

  [selL2, selL1, selL0, inpOffset, selOp].forEach(el => {
    el.addEventListener('change', () => {
      addrState.l2 = Number(selL2.value);
      addrState.l1 = Number(selL1.value);
      addrState.l0 = Number(selL0.value);
      addrState.off = Number(inpOffset.value);
      if (el === selL0) {
        if (addrState.l0 === 0) leafFlags = { V: true, R: true, W: false, X: true, U: true };
        else if (addrState.l0 === 1) leafFlags = { V: true, R: true, W: true, X: false, U: true };
        else leafFlags = { V: false, R: false, W: false, X: false, U: false };
        syncFlagButtons();
      }
      toggleWriteRow();
      resetVisuals();
    });
  });

  presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      presetChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const p = chip.dataset.preset;
      if (p === 'code') {
        addrState = { l2: 0, l1: 0, l0: 0, off: 128 };
        selOp.value = 'X';
        leafFlags = { V: true, R: true, W: false, X: true, U: true };
      } else if (p === 'heap') {
        addrState = { l2: 0, l1: 1, l0: 1, off: 128 };
        selOp.value = 'W';
        inpWriteVal.value = 'saldo=2500';
        leafFlags = { V: true, R: true, W: true, X: false, U: true };
      } else if (p === 'readonly') {
        addrState = { l2: 0, l1: 0, l0: 0, off: 64 };
        selOp.value = 'W';
        inpWriteVal.value = 'HACK';
        leafFlags = { V: true, R: true, W: false, X: true, U: true };
      } else if (p === 'unmapped') {
        addrState = { l2: 0, l1: 0, l0: 2, off: 0 };
        selOp.value = 'R';
        leafFlags = { V: false, R: false, W: false, X: false, U: false };
      }
      syncSelectWithState(selL2, addrState.l2);
      syncSelectWithState(selL1, addrState.l1);
      syncSelectWithState(selL0, addrState.l0);
      syncSelectWithState(inpOffset, addrState.off);
      toggleWriteRow();
      syncFlagButtons();
      resetVisuals();
      btnRun.click();
    });
  });

  toggleWriteRow();
  syncFlagButtons();
  resetVisuals();
}

/* =========================================================
   3. TLB & CONTEXT SWITCH SIMULATOR
   ========================================================= */
function initTlbSimulator() {
  const slotsEl = document.getElementById('tlbSlots');
  const procBadge = document.getElementById('tlbProcBadge');
  const statHits = document.getElementById('statHits');
  const statMisses = document.getElementById('statMisses');
  const flowCheck = document.getElementById('flowCheck');
  const flowWalk = document.getElementById('flowWalk');
  const flowRam = document.getElementById('flowRam');
  const feedback = document.getElementById('tlbFeedback');
  const reqBtns = Array.from(document.querySelectorAll('.tlb-req'));
  const btnSwitch = document.getElementById('btnContextSwitch');

  const MAX_TLB = 3;
  const pageMaps = {
    A: { 0: 12, 1: 7, 2: 19, 3: 4 },
    B: { 0: 25, 1: 3, 2: 18, 3: 9 },
  };

  let proc = 'A';
  let tlb = []; // [{ vpage, frame }]
  let hits = 0;
  let misses = 0;

  function renderTlb(flashIndex = -1, flashType = '') {
    procBadge.textContent = proc === 'A' ? 'Proceso A' : 'Proceso B';
    procBadge.className = `badge-small ${proc === 'B' ? 'procB' : ''}`;
    statHits.textContent = hits;
    statMisses.textContent = misses;

    slotsEl.innerHTML = '';
    for (let i = 0; i < MAX_TLB; i++) {
      const entry = tlb[i];
      const div = document.createElement('div');
      if (entry) {
        div.className = `tlb-slot ${i === flashIndex ? flashType : ''}`;
        div.innerHTML = `<span>Pág. Virtual ${entry.vpage}</span><span>→ Frame #${entry.frame}</span>`;
      } else {
        div.className = 'tlb-slot empty';
        div.textContent = '(entrada vacía)';
      }
      slotsEl.appendChild(div);
    }
  }

  function resetFlow() {
    [flowCheck, flowWalk, flowRam].forEach(el => {
      el.className = 'flow-step';
    });
  }

  reqBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const vpage = Number(btn.dataset.page);
      const frame = pageMaps[proc][vpage];
      resetFlow();

      const foundIdx = tlb.findIndex(e => e.vpage === vpage);
      if (foundIdx !== -1) {
        // TLB HIT
        hits++;
        flowCheck.classList.add('hit-step');
        flowWalk.classList.add('skipped');
        flowRam.classList.add('hit-step');
        renderTlb(foundIdx, 'hit-flash');
        feedback.className = 'callout-bar success';
        feedback.innerHTML = `⚡ <strong>¡TLB HIT!</strong> La MMU ya recordaba que <code>Pág. ${vpage} → Frame #${frame}</code>. Se ahorró los 3 viajes a la RAM de las tablas de páginas.`;
      } else {
        // TLB MISS
        misses++;
        if (tlb.length >= MAX_TLB) tlb.shift();
        tlb.push({ vpage, frame });
        flowCheck.classList.add('miss-step');
        flowWalk.classList.add('miss-step');
        flowRam.classList.add('active');
        renderTlb(tlb.length - 1, 'miss-flash');
        feedback.className = 'callout-bar warn';
        feedback.innerHTML = `🐢 <strong>TLB MISS:</strong> No estaba en caché. La MMU recorrió L2 → L1 → L0 en RAM, encontró <code>Frame #${frame}</code> y lo guardó en la TLB para la próxima vez.`;
      }
    });
  });

  btnSwitch.addEventListener('click', () => {
    proc = proc === 'A' ? 'B' : 'A';
    tlb = []; // TLB Flush (sfence.vma)
    resetFlow();
    renderTlb();
    feedback.className = 'callout-bar';
    feedback.innerHTML = `🔄 <strong>Context Switch → Proceso ${proc} (TLB Flush):</strong> xv6 cambió el registro <code>satp</code> y vació toda la TLB (<code>sfence.vma</code>). Así el Proceso ${proc} nunca puede usar por error las traducciones viejas del otro proceso.`;
  });

  renderTlb();
}

/* =========================================================
   4. KERNEL ADDRESS SPACE IN XV6
   ========================================================= */
function initKernelMap() {
  const blocks = Array.from(document.querySelectorAll('.kblock'));
  const badge = document.getElementById('kDetailBadge');
  const title = document.getElementById('kDetailTitle');
  const desc = document.getElementById('kDetailDesc');
  const virtAddr = document.getElementById('kVirtAddr');
  const physAddr = document.getElementById('kPhysAddr');
  const mapArrow = document.getElementById('kMapArrow');
  const why = document.getElementById('kDetailWhy');
  const btnOverflow = document.getElementById('btnOverflow');
  const guardBlock = document.getElementById('kGuardBlock');
  const stackBlock = document.getElementById('kStackBlock');
  const btnMapKernel = document.getElementById('btnMapKernel');
  const btnMapUser = document.getElementById('btnMapUser');
  const kmapColTitle = document.getElementById('kmapColTitle');
  const kmapColSub = document.getElementById('kmapColSub');

  let currentMapMode = 'kernel';

  const regions = {
    trampoline: {
      badge: 'Excepción · Compartida en ambos mapas',
      badgeCls: 'exception',
      title: 'Página Trampolín (Trampoline)',
      desc: 'Contiene el código assembler que ejecuta la transición entre modo usuario y modo kernel. Es la <strong>única página del kernel</strong> que está mapeada exactamente en la misma dirección virtual (<code>MAXVA</code>) tanto en el mapa del proceso como en el del kernel.',
      virt: 'MAXVA - 4KB (cima)',
      phys: 'Dentro de Kernel Text',
      arrow: '⤴ (No directo)',
      why: '<strong>¿Por qué?</strong> Cuando xv6 cambia el registro <code>satp</code> para cambiar de tabla de páginas, la CPU puede seguir ejecutando la siguiente instrucción sin "caerse al vacío".',
    },
    trapframe: {
      badge: 'Mapa del Proceso (1 por proceso)',
      badgeCls: 'exception',
      title: 'Trapframe (Foto de los registros)',
      desc: 'Vive justo debajo del Trampoline en el <strong>mapa de cada proceso</strong> (con permisos solo para el kernel). Allí el Trampoline guarda todos los registros de usuario antes de pasar al kernel y los restaura al volver.',
      virt: 'Debajo de Trampoline (en User)',
      phys: 'Frame en RAM (p→trapframe)',
      arrow: '⤵ (Mapeado por proceso)',
      why: '<strong>¿Por qué no aparece fijo en el mapa del Kernel?</strong> Porque hay <em>un Trapframe por cada proceso</em>. Desde el kernel, xv6 accede al <code>p→trapframe</code> de cada proceso directamente a través del <strong>mapeo directo de la RAM</strong>.',
    },
    guard: {
      badge: 'Trampa de Seguridad',
      badgeCls: 'danger',
      title: 'Guard Page (Página de Protección)',
      desc: 'Es una dirección virtual dejada intencionalmente SIN mapear (bit <code>V = 0</code>) justo debajo de la pila de kernel (Kstack) de cada proceso.',
      virt: 'Debajo de cada Kstack',
      phys: '∅ Ninguna (V = 0)',
      arrow: '✕ (Bloqueado)',
      why: '<strong>¿Por qué?</strong> Las pilas crecen hacia abajo. Si una función del kernel se desborda (Stack Overflow), pisa la Guard Page y dispara un fallo inmediato en lugar de corromper otra memoria.',
    },
    kstack: {
      badge: 'Excepción al Mapeo Directo',
      badgeCls: 'exception',
      title: 'Kstack (Pila del Kernel por proceso)',
      desc: 'Cada proceso tiene su propia pila privada para cuando ejecuta código dentro del kernel. Se mapea en direcciones virtuales altas para poder dejar una Guard Page sin mapear justo debajo.',
      virt: 'Zona alta (arriba de PHYSTOP)',
      phys: 'Un frame cualquiera de RAM',
      arrow: '⤵ (No directo)',
      why: '<strong>¿Por qué?</strong> Al mapearla en la zona alta, xv6 rodea cada pila con una Guard Page sin desperdiciar RAM física real.',
    },
    freemem: {
      badge: 'Mapeo Directo (VA == PA)',
      badgeCls: '',
      title: 'RAM Física (Free Memory + páginas de procesos)',
      desc: 'Todo el bloque de RAM física entre el fin del kernel y <code>PHYSTOP (0x88000000)</code>. De aquí salen las páginas que entrega <code>kalloc()</code>: páginas de usuario, tablas de páginas y los <code>p→trapframe</code> de cada proceso.',
      virt: 'Fin del Kernel – 0x88000000',
      phys: 'Fin del Kernel – 0x88000000',
      arrow: '═══▶ (Directo)',
      why: '<strong>¿Por qué?</strong> Gracias al mapeo directo, el kernel puede leer o escribir cualquier página física (como el <code>trapframe</code> o la memoria del hijo en <code>fork()</code>) usando su dirección física directamente como puntero.',
    },
    kdata: {
      badge: 'Mapeo Directo (VA == PA)',
      badgeCls: '',
      title: 'Kernel Data (Variables y estructuras del Kernel)',
      desc: 'Aquí viven las tablas de procesos (<code>proc[]</code>), locks, buffers y variables globales de xv6. Tiene permisos de lectura y escritura (<code>RW-</code>), pero NO ejecución.',
      virt: 'Justo arriba de Kernel Text',
      phys: 'Idéntica a la virtual',
      arrow: '═══▶ (Directo)',
      why: '<strong>¿Por qué sin X?</strong> Evita que por un bug se ejecuten datos como si fueran instrucciones del procesador.',
    },
    ktext: {
      badge: 'Mapeo Directo (VA == PA)',
      badgeCls: '',
      title: 'Kernel Text (Código del Kernel · KERNBASE)',
      desc: 'Las instrucciones del propio sistema operativo xv6, empezando exactamente en <code>KERNBASE = 0x80000000</code>. Solo lectura y ejecución (<code>R-X</code>).',
      virt: '0x80000000',
      phys: '0x80000000',
      arrow: '═══▶ (Directo)',
      why: '<strong>¿Por qué solo R-X?</strong> Así ni siquiera un error del propio kernel puede sobrescribir accidentalmente su propio código.',
    },
    uheap: {
      badge: 'Mapa del Proceso (User Space)',
      badgeCls: '',
      title: 'Heap del Proceso (crece hacia arriba)',
      desc: 'Memoria dinámica pedida en ejecución con <code>malloc()</code> / <code>sbrk()</code>. Crece hacia arriba a medida que el kernel mapea nuevos frames de <code>kalloc()</code>.',
      virt: 'Arriba del User Stack',
      phys: 'Frames dispersos en RAM',
      arrow: '⇢ (Por tabla de páginas)',
      why: '<strong>En xv6:</strong> A diferencia de Linux donde el stack está arriba del todo, en xv6 el <em>User Stack</em> es fijo debajo del <em>Heap</em>, así el Heap tiene todo el espacio hacia arriba libre hasta el Trapframe.',
    },
    ustack: {
      badge: 'Mapa del Proceso (User Space)',
      badgeCls: '',
      title: 'User Stack (Pila de usuario)',
      desc: 'Guarda las variables locales y llamadas a funciones del programa en modo usuario. Debajo tiene una página de protección (guard page) para detectar desbordamientos.',
      virt: 'Arriba de Text & Data',
      phys: 'Frame en RAM física',
      arrow: '⇢ (Por tabla de páginas)',
      why: '<strong>Aislamiento:</strong> Es totalmente independiente del <code>Kstack</code> que usa el proceso cuando entra al kernel.',
    },
    utext: {
      badge: 'Mapa del Proceso (User Space)',
      badgeCls: '',
      title: 'User Text & Data (desde 0x0)',
      desc: 'El código compilado del programa y sus variables globales, siempre arrancando en la dirección virtual <code>0x0</code> para cada proceso.',
      virt: '0x00000000 en adelante',
      phys: 'Frames en RAM física',
      arrow: '⇢ (Por tabla de páginas)',
      why: '<strong>Transparencia:</strong> Todos los procesos creen empezar en <code>0x0</code> gracias a que cada uno tiene su propia tabla de páginas.',
    },
  };

  function selectRegion(key) {
    const r = regions[key];
    if (!r) return;
    blocks.forEach(b => b.classList.toggle('active', b.dataset.kregion === key));
    badge.textContent = r.badge;
    badge.className = `detail-badge ${r.badgeCls}`;
    title.textContent = r.title;
    desc.innerHTML = r.desc;
    virtAddr.textContent = r.virt;
    physAddr.textContent = r.phys;
    mapArrow.textContent = r.arrow;
    why.innerHTML = r.why;
  }

  function setMapMode(mode) {
    currentMapMode = mode;
    btnMapKernel.classList.toggle('active', mode === 'kernel');
    btnMapUser.classList.toggle('active', mode === 'user');
    btnOverflow.style.display = mode === 'kernel' ? 'inline-flex' : 'none';
    kmapColTitle.textContent =
      mode === 'kernel' ? 'Espacio Virtual del Kernel' : 'Espacio Virtual de un Proceso (User)';
    kmapColSub.textContent =
      mode === 'kernel'
        ? 'Compartido por el Kernel · de 0 hasta MAXVA'
        : 'Privado de cada proceso · de 0 hasta MAXVA';

    blocks.forEach(b => {
      const m = b.dataset.map;
      b.style.display = m === 'both' || m === mode ? 'flex' : 'none';
    });

    selectRegion(mode === 'kernel' ? 'ktext' : 'trapframe');
  }

  blocks.forEach(b => {
    b.addEventListener('click', () => selectRegion(b.dataset.kregion));
  });

  btnMapKernel.addEventListener('click', () => setMapMode('kernel'));
  btnMapUser.addEventListener('click', () => setMapMode('user'));

  btnOverflow.addEventListener('click', () => {
    if (currentMapMode !== 'kernel') setMapMode('kernel');
    selectRegion('kstack');
    stackBlock.classList.add('active');
    setTimeout(() => {
      selectRegion('guard');
      guardBlock.classList.add('overflow-hit');
      title.textContent = '🚨 ¡Stack Overflow atrapado por la Guard Page!';
      desc.innerHTML =
        'La pila <code>Kstack</code> creció demasiado hacia abajo e intentó escribir en la <strong>Guard Page</strong>. Como tiene <code>V = 0</code>, el hardware frenó el desastre al instante (Kernel Panic) antes de dañar otra memoria.';
      setTimeout(() => guardBlock.classList.remove('overflow-hit'), 1500);
    }, 350);
  });

  setMapMode('kernel');
}

/* =========================================================
   5. KALLOC, KFREE & SBRK SIMULATOR
   ========================================================= */
function initKallocSimulator() {
  const heapBox = document.getElementById('heapBox');
  const freelistBox = document.getElementById('freelistBox');
  const stepsEl = document.getElementById('kallocSteps');
  const freeCountBadge = document.getElementById('freeCountBadge');
  const feedback = document.getElementById('kallocFeedback');
  const btnGrow = document.getElementById('btnSbrkGrow');
  const btnShrink = document.getElementById('btnSbrkShrink');
  const btnReset = document.getElementById('btnKallocReset');

  let freeStack = [];
  let heapPages = [];

  function initData() {
    freeStack = [18, 14, 11, 9, 6]; // top is index 0 (LIFO)
    heapPages = []; // [{ vpage, frame }]
    stepsEl.innerHTML = `<li>Apretá <strong>"+ Pedir 4 KB"</strong> para ver cómo colaboran <code>sbrk</code>, <code>kalloc</code> y <code>walk</code>.</li>`;
    feedback.className = 'callout-bar';
    feedback.innerHTML = `🧩 <strong>Fijate en el orden:</strong> <code>kmem.freelist</code> funciona como una <strong>pila (LIFO)</strong>. El último frame que liberás con <code>kfree()</code> es el primero que te vuelve a dar <code>kalloc()</code>.`;
    render();
  }

  function render() {
    freeCountBadge.textContent = `Frames libres: ${freeStack.length}`;

    // Render Heap (bottom to top)
    heapBox.innerHTML = '';
    const brkKb = 4 + heapPages.length * 4;
    const brkLine = document.createElement('div');
    brkLine.className = 'brk-line';
    brkLine.textContent = `p→brk (${brkKb} KB)`;
    heapBox.appendChild(brkLine);

    for (let i = heapPages.length - 1; i >= 0; i--) {
      const hp = heapPages[i];
      const div = document.createElement('div');
      div.className = 'heap-page';
      div.innerHTML = `<span>Heap Pág. ${hp.vpage} (+4 KB)</span><code>→ Frame #${hp.frame}</code>`;
      heapBox.appendChild(div);
    }

    const baseDiv = document.createElement('div');
    baseDiv.className = 'heap-page base';
    baseDiv.innerHTML = `<span>Código y Datos iniciales</span><code>0 – 4 KB</code>`;
    heapBox.appendChild(baseDiv);

    // Render Freelist Stack
    freelistBox.innerHTML = '';
    if (freeStack.length === 0) {
      freelistBox.innerHTML = `<div class="free-node" style="justify-content:center;color:#94a3b8;border-style:dashed;">kmem.freelist → NULL (sin RAM libre)</div>`;
    } else {
      freeStack.forEach((frameId, idx) => {
        const nextFrame = freeStack[idx + 1];
        const div = document.createElement('div');
        div.className = `free-node ${idx === 0 ? 'head' : ''}`;
        div.innerHTML = `
          <span>${idx === 0 ? 'kmem.freelist → ' : ''}Frame #${frameId}</span>
          <span class="free-next">next: ${nextFrame !== undefined ? '#' + nextFrame : 'NULL'}</span>
        `;
        freelistBox.appendChild(div);
      });
    }
  }

  btnGrow.addEventListener('click', () => {
    if (freeStack.length === 0) {
      feedback.className = 'callout-bar error';
      feedback.innerHTML = `⚠️ <strong>¡Sin memoria física!</strong> <code>kalloc()</code> devolvió <code>0 (NULL)</code> porque <code>kmem.freelist</code> está vacía. Probá liberar una página con <code>kfree</code>.`;
      return;
    }
    const poppedFrame = freeStack.shift();
    const newVPage = heapPages.length + 1;
    heapPages.push({ vpage: newVPage, frame: poppedFrame });

    stepsEl.innerHTML = `
      <li>El proceso llama a <code>sbrk(+4096)</code> pidiendo más Heap.</li>
      <li><code>kalloc()</code> toma el tope de la pila: <strong>Frame #${poppedFrame}</strong> (protegido con spinlock).</li>
      <li><code>walk(pagetable, va, alloc=1)</code> mapea <code>Heap Pág. ${newVPage} → Frame #${poppedFrame}</code> y sube <code>p→brk</code>.</li>
    `;
    feedback.className = 'callout-bar success';
    feedback.innerHTML = `✅ <strong>¡Página asignada!</strong> El proceso solo ve que su Heap creció ordenadamente 4 KB hacia arriba; detrás de escena recibió el <strong>Frame físico #${poppedFrame}</strong>.`;
    render();
  });

  btnShrink.addEventListener('click', () => {
    if (heapPages.length === 0) {
      feedback.className = 'callout-bar warn';
      feedback.innerHTML = `ℹ️ El Heap ya está en su tamaño base. Pedí una página primero con <strong>"+ Pedir 4 KB"</strong>.`;
      return;
    }
    const removed = heapPages.pop();
    freeStack.unshift(removed.frame);

    stepsEl.innerHTML = `
      <li>El kernel desmapea <code>Heap Pág. ${removed.vpage}</code> de la tabla de páginas y baja <code>p→brk</code>.</li>
      <li><code>kfree(Frame #${removed.frame})</code> guarda <code>struct run *next</code> adentro de la propia página vacía.</li>
      <li>Engancha <strong>Frame #${removed.frame}</strong> al <strong>principio</strong> de <code>kmem.freelist</code> (LIFO).</li>
    `;
    feedback.className = 'callout-bar';
    feedback.innerHTML = `♻️ <strong>Página reciclada:</strong> El <strong>Frame #${removed.frame}</strong> volvió al tope de <code>kmem.freelist</code>. Si pedís memoria de nuevo, va a ser el primero en salir.`;
    render();
  });

  btnReset.addEventListener('click', initData);
  initData();
}

/* =========================================================
   6. FAT (FILE ALLOCATION TABLE) SIMULATOR
   ========================================================= */
function initFatSimulator() {
  const dirListEl = document.getElementById('fatDirList');
  const fatTableEl = document.getElementById('fatTableList');
  const diskGridEl = document.getElementById('fatDiskGrid');
  const chainBarEl = document.getElementById('fatChainBar');
  const freeBadgeEl = document.getElementById('fatFreeBadge');
  const feedbackEl = document.getElementById('fatFeedback');

  const btnTrace = document.getElementById('btnFatTrace');
  const btnCreate = document.getElementById('btnFatCreate');
  const btnDefrag = document.getElementById('btnFatDefrag');
  const btnReset = document.getElementById('btnFatReset');

  const TOTAL_CLUSTERS = 12;
  const palette = [
    { bg: '#e6f6f6', border: '#0f8b8d', swatch: '#0f8b8d' },
    { bg: '#fffbeb', border: '#d97706', swatch: '#d97706' },
    { bg: '#eef2ff', border: '#4f46e5', swatch: '#4f46e5' },
    { bg: '#fdf0ec', border: '#e76f51', swatch: '#e76f51' },
    { bg: '#ecfdf5', border: '#059669', swatch: '#059669' },
  ];
  const extraNames = ['VIDEO.MP4', 'TP_SO.PDF', 'BACKUP.ZIP', 'DATOS.CSV', 'CLASE.TXT'];

  let fat = []; // 'RES' | 0 (free) | number (next) | 'EOF'
  let files = []; // [{ id, name, start, colorIdx }]
  let selectedFileId = null;
  let extraCounter = 0;
  let traceTimer = null;
  let activeTraceCluster = null;

  function stopTrace() {
    clearInterval(traceTimer);
    traceTimer = null;
    activeTraceCluster = null;
  }

  function getChain(startCluster) {
    const chain = [];
    let curr = startCluster;
    let guard = 0;
    while (typeof curr === 'number' && curr >= 2 && curr < TOTAL_CLUSTERS && guard < TOTAL_CLUSTERS) {
      chain.push(curr);
      const next = fat[curr];
      if (next === 'EOF' || next === 0 || next === 'RES') break;
      curr = next;
      guard++;
    }
    return chain;
  }

  function isFragmented(chain) {
    for (let i = 1; i < chain.length; i++) {
      if (chain[i] !== chain[i - 1] + 1) return true;
    }
    return false;
  }

  function getOwnerMap() {
    const map = {};
    files.forEach(f => {
      const ch = getChain(f.start);
      ch.forEach((c, idx) => {
        map[c] = { file: f, part: idx + 1, total: ch.length };
      });
    });
    return map;
  }

  function initData() {
    stopTrace();
    extraCounter = 0;
    fat = Array(TOTAL_CLUSTERS).fill(0);
    fat[0] = 'RES';
    fat[1] = 'RES';

    // FOTO.JPG: 2 -> 5 -> 8 -> EOF (fragmented, like the class slide)
    fat[2] = 5; fat[5] = 8; fat[8] = 'EOF';
    // NOTAS.TXT: 4 -> EOF
    fat[4] = 'EOF';
    // MUSICA.MP3: 6 -> 9 -> 11 -> EOF (fragmented)
    fat[6] = 9; fat[9] = 11; fat[11] = 'EOF';

    files = [
      { id: 1, name: 'FOTO.JPG', start: 2, colorIdx: 0 },
      { id: 2, name: 'NOTAS.TXT', start: 4, colorIdx: 1 },
      { id: 3, name: 'MUSICA.MP3', start: 6, colorIdx: 2 },
    ];
    selectedFileId = 1;
    feedbackEl.className = 'callout-bar';
    feedbackEl.innerHTML = `💾 <strong>Probá esto:</strong> Hacé clic en <code>FOTO.JPG</code> y apretá <strong>"Seguir cadena paso a paso"</strong> para ver cómo FAT salta de cluster en cluster (<code>2 → 5 → 8 → EOF</code>).`;
    render();
  }

  function render() {
    const freeCount = fat.filter(v => v === 0).length;
    freeBadgeEl.textContent = `Clusters libres (0): ${freeCount}`;

    const ownerMap = getOwnerMap();
    const selectedFile = files.find(f => f.id === selectedFileId) || null;
    const selectedChain = selectedFile ? getChain(selectedFile.start) : [];

    // 1. Chain Bar
    if (selectedFile) {
      const fragTag = isFragmented(selectedChain)
        ? `<span style="margin-left:auto;color:#b45309;font-weight:700;">⚠️ Archivo fragmentado</span>`
        : `<span style="margin-left:auto;color:#059669;font-weight:700;">✅ Contiguo en disco</span>`;
      chainBarEl.innerHTML =
        `<span><strong>${selectedFile.name}</strong>:</span>` +
        `<span class="chain-node">Dir → ${selectedFile.start}</span>` +
        selectedChain
          .map(
            c =>
              `<span class="chain-arrow">→</span><span class="chain-node ${
                activeTraceCluster === c ? 'lit' : ''
              }">Cluster ${c}</span>`
          )
          .join('') +
        `<span class="chain-arrow">→</span><span class="chain-node eof ${
          activeTraceCluster === 'EOF' ? 'lit' : ''
        }">EOF</span>` +
        fragTag;
    } else {
      chainBarEl.innerHTML = `<span class="muted">No hay archivos seleccionados. Creá uno o reiniciá el disco.</span>`;
    }

    // 2. Root Directory
    dirListEl.innerHTML = '';
    if (files.length === 0) {
      dirListEl.innerHTML = `<div class="muted" style="padding:12px;text-align:center;border:1px dashed var(--border);border-radius:10px;">Directorio vacío</div>`;
    }
    files.forEach(f => {
      const col = palette[f.colorIdx % palette.length];
      const ch = getChain(f.start);
      const card = document.createElement('div');
      card.className = `fat-file-card ${f.id === selectedFileId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="fat-file-info">
          <span class="file-swatch" style="background:${col.swatch}"></span>
          <div>
            <span class="fat-file-name">${f.name}</span>
            <span class="fat-file-meta">1er cluster: <strong>${f.start}</strong> · ${ch.length} cluster${ch.length > 1 ? 's' : ''}</span>
          </div>
        </div>
        <button type="button" class="fat-del-btn" title="Borrar archivo">🗑️</button>
      `;
      card.addEventListener('click', e => {
        if (e.target.closest('.fat-del-btn')) return;
        stopTrace();
        selectedFileId = f.id;
        feedbackEl.className = 'callout-bar';
        feedbackEl.innerHTML = `📂 <strong>${f.name}</strong> empieza en el <strong>Cluster ${f.start}</strong>. Seguí su cadena en la Tabla FAT: <code>${ch.join(' → ')} → EOF</code>.`;
        render();
      });
      card.querySelector('.fat-del-btn').addEventListener('click', () => {
        stopTrace();
        ch.forEach(c => (fat[c] = 0));
        files = files.filter(item => item.id !== f.id);
        if (selectedFileId === f.id) selectedFileId = files[0]?.id ?? null;
        feedbackEl.className = 'callout-bar warn';
        feedbackEl.innerHTML = `🗑️ <strong>${f.name} borrado:</strong> FAT puso en <code>0 (Libre)</code> las entradas <code>${ch.join(', ')}</code>. Esos huecos ahora pueden reutilizarse (generando fragmentación).`;
        render();
      });
      dirListEl.appendChild(card);
    });

    // 3. FAT Table
    fatTableEl.innerHTML = '';
    for (let i = 0; i < TOTAL_CLUSTERS; i++) {
      const val = fat[i];
      const owner = ownerMap[i];
      const inChain = selectedChain.includes(i);
      const row = document.createElement('div');
      let cls = 'fat-row';
      let rightTxt = '';
      if (val === 'RES') {
        cls += ' reserved';
        rightTxt = 'Reservado';
      } else if (val === 0) {
        cls += ' free';
        rightTxt = '0 (Libre)';
      } else if (val === 'EOF') {
        rightTxt = 'EOF (Fin)';
      } else {
        rightTxt = `→ ${val}`;
      }
      if (inChain) cls += ' in-chain';
      if (activeTraceCluster === i) cls += ' trace-active';
      row.className = cls;
      if (owner && activeTraceCluster !== i) {
        const col = palette[owner.file.colorIdx % palette.length];
        row.style.background = col.bg;
        row.style.borderColor = col.border;
      }
      row.innerHTML = `<span>FAT[${i}]</span><span>${rightTxt}</span>`;
      fatTableEl.appendChild(row);
    }

    // 4. Disk Clusters
    diskGridEl.innerHTML = '';
    for (let i = 0; i < TOTAL_CLUSTERS; i++) {
      const val = fat[i];
      const owner = ownerMap[i];
      const inChain = selectedChain.includes(i);
      const cell = document.createElement('div');
      let cls = 'fat-cluster';
      if (val === 'RES') cls += ' reserved';
      else if (val === 0) cls += ' free';
      if (inChain) cls += ' in-chain';
      if (activeTraceCluster === i) cls += ' trace-active';
      cell.className = cls;

      if (owner) {
        const col = palette[owner.file.colorIdx % palette.length];
        cell.style.background = col.bg;
        cell.style.borderColor = col.border;
      }

      const body =
        val === 'RES'
          ? 'Sistema'
          : owner
            ? `${owner.file.name} (${owner.part}/${owner.total})`
            : 'Libre';

      cell.innerHTML = `
        <span class="cluster-id">Cluster #${i}</span>
        <span class="cluster-body">${body}</span>
      `;
      diskGridEl.appendChild(cell);
    }
  }

  btnTrace.addEventListener('click', () => {
    const selectedFile = files.find(f => f.id === selectedFileId);
    if (!selectedFile) return;
    stopTrace();
    const chain = getChain(selectedFile.start);
    let step = 0;

    function tick() {
      if (step < chain.length) {
        const c = chain[step];
        activeTraceCluster = c;
        const next = fat[c];
        feedbackEl.className = 'callout-bar';
        if (next === 'EOF') {
          feedbackEl.innerHTML = `🔎 <strong>Paso ${step + 1}:</strong> Leemos datos del <strong>Cluster #${c}</strong> y consultamos <code>FAT[${c}] = EOF</code> → ¡llegamos al final de <strong>${selectedFile.name}</strong>!`;
        } else {
          feedbackEl.innerHTML = `🔎 <strong>Paso ${step + 1}:</strong> Leemos datos del <strong>Cluster #${c}</strong> y consultamos <code>FAT[${c}] = ${next}</code> → el siguiente pedazo está en el <strong>Cluster #${next}</strong>.`;
        }
        render();
        step++;
      } else {
        activeTraceCluster = 'EOF';
        feedbackEl.className = 'callout-bar success';
        feedbackEl.innerHTML = `✅ <strong>Archivo reconstruido:</strong> <strong>${selectedFile.name}</strong> se leyó completo siguiendo la lista enlazada <code>${chain.join(' → ')} → EOF</code>.`;
        render();
        clearInterval(traceTimer);
        traceTimer = null;
      }
    }

    tick();
    traceTimer = setInterval(tick, 900);
  });

  btnCreate.addEventListener('click', () => {
    stopTrace();
    const freeClusters = [];
    for (let i = 2; i < TOTAL_CLUSTERS; i++) {
      if (fat[i] === 0) freeClusters.push(i);
    }
    if (freeClusters.length < 3) {
      feedbackEl.className = 'callout-bar error';
      feedbackEl.innerHTML = `⚠️ <strong>Sin espacio suficiente:</strong> Se necesitan 3 clusters libres (<code>FAT[i] == 0</code>), pero solo quedan ${freeClusters.length}. Borrá algún archivo primero.`;
      return;
    }

    const chosen = freeClusters.slice(0, 3);
    fat[chosen[0]] = chosen[1];
    fat[chosen[1]] = chosen[2];
    fat[chosen[2]] = 'EOF';

    const name = extraNames[extraCounter % extraNames.length];
    extraCounter++;
    const newId = Date.now();
    files.push({
      id: newId,
      name,
      start: chosen[0],
      colorIdx: (files.length + extraCounter) % palette.length,
    });
    selectedFileId = newId;

    const fragMsg = isFragmented(chosen)
      ? 'Como los huecos libres estaban separados, el archivo quedó <strong>fragmentado</strong>.'
      : 'Los 3 huecos estaban pegados, así que quedó <strong>contiguo</strong>.';

    feedbackEl.className = 'callout-bar success';
    feedbackEl.innerHTML = `📄 <strong>${name} creado:</strong> FAT escaneó buscando entradas en <code>0</code> y enlazó <code>${chosen.join(' → ')} → EOF</code>. ${fragMsg}`;
    render();
  });

  btnDefrag.addEventListener('click', () => {
    stopTrace();
    const lengths = files.map(f => ({ file: f, len: getChain(f.start).length }));
    fat = Array(TOTAL_CLUSTERS).fill(0);
    fat[0] = 'RES';
    fat[1] = 'RES';

    let cursor = 2;
    lengths.forEach(({ file, len }) => {
      file.start = cursor;
      for (let k = 0; k < len; k++) {
        fat[cursor] = k === len - 1 ? 'EOF' : cursor + 1;
        cursor++;
      }
    });

    feedbackEl.className = 'callout-bar success';
    feedbackEl.innerHTML = `✨ <strong>¡Disco desfragmentado!</strong> Ahora todos los archivos ocupan clusters contiguos en el disco y el espacio libre (<code>0</code>) quedó agrupado al final. Esto mejora mucho la velocidad de lectura secuencial.`;
    render();
  });

  btnReset.addEventListener('click', initData);
  initData();
}

/* =========================================================
   7. CPU SCHEDULER SIMULATORS (CLASSIC, MLFQ, CFS + XV6)
   ========================================================= */
function initSchedulerSimulator() {
  // --- Sub-tabs switching ---
  const tabs = Array.from(document.querySelectorAll('.sched-tab'));
  const panes = {
    classic: document.getElementById('paneClassic'),
    mlfq: document.getElementById('paneMlfq'),
    cfs: document.getElementById('paneCfs'),
  };

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      Object.values(panes).forEach(p => p.classList.remove('active'));
      panes[tab.dataset.schedTab]?.classList.add('active');
    });
  });

  // -------------------------------------------------------
  // TAB 1: CLASSIC POLICIES (FIFO, SJF, STCF, RR)
  // -------------------------------------------------------
  const policyBtns = Array.from(document.querySelectorAll('#paneClassic .chip[data-policy]'));
  const btnArrSame = document.getElementById('btnArrSame');
  const btnArrLate = document.getElementById('btnArrLate');
  const lblArrB = document.getElementById('lblArrB');
  const lblArrC = document.getElementById('lblArrC');
  const rrQuantumWrap = document.getElementById('rrQuantumWrap');
  const rrQuantumSel = document.getElementById('rrQuantum');
  const ganttBar = document.getElementById('ganttBar');
  const metricTurnaround = document.getElementById('metricTurnaround');
  const metricResponse = document.getElementById('metricResponse');
  const metricType = document.getElementById('metricType');
  const classicFeedback = document.getElementById('classicFeedback');

  let currentPolicy = 'FIFO';
  let lateArrival = false;

  function simulateClassic(policy, isLate, quantum) {
    const arrBC = isLate ? 10 : 0;
    const jobs = [
      { id: 'A', arrival: 0, burst: 60, rem: 60, firstRun: null, finish: null },
      { id: 'B', arrival: arrBC, burst: 10, rem: 10, firstRun: null, finish: null },
      { id: 'C', arrival: arrBC, burst: 10, rem: 10, firstRun: null, finish: null },
    ];

    const segs = [];
    let t = 0;

    function pushSeg(id, dur) {
      if (segs.length && segs[segs.length - 1].id === id) {
        segs[segs.length - 1].dur += dur;
      } else {
        segs.push({ id, dur });
      }
    }

    if (policy === 'FIFO') {
      const order = [...jobs].sort((a, b) => a.arrival - b.arrival);
      order.forEach(j => {
        j.firstRun = t;
        pushSeg(j.id, j.burst);
        t += j.burst;
        j.finish = t;
      });
    } else if (policy === 'SJF') {
      while (jobs.some(j => j.rem > 0)) {
        const ready = jobs.filter(j => j.rem > 0 && j.arrival <= t);
        ready.sort((a, b) => a.burst - b.burst);
        const cur = ready[0];
        cur.firstRun = t;
        pushSeg(cur.id, cur.rem);
        t += cur.rem;
        cur.rem = 0;
        cur.finish = t;
      }
    } else if (policy === 'STCF') {
      while (jobs.some(j => j.rem > 0)) {
        const ready = jobs.filter(j => j.rem > 0 && j.arrival <= t);
        ready.sort((a, b) => a.rem - b.rem);
        const cur = ready[0];
        if (cur.firstRun === null) cur.firstRun = t;
        pushSeg(cur.id, 1);
        cur.rem -= 1;
        t += 1;
        if (cur.rem === 0) cur.finish = t;
      }
    } else if (policy === 'RR') {
      const queue = [];
      const enqueued = new Set();
      function enqueueArrivals(upTo) {
        jobs.forEach(j => {
          if (!enqueued.has(j.id) && j.arrival <= upTo) {
            queue.push(j);
            enqueued.add(j.id);
          }
        });
      }
      enqueueArrivals(0);
      while (queue.length > 0) {
        const cur = queue.shift();
        if (cur.firstRun === null) cur.firstRun = t;
        const slice = Math.min(quantum, cur.rem);
        pushSeg(cur.id, slice);
        t += slice;
        cur.rem -= slice;
        enqueueArrivals(t);
        if (cur.rem > 0) {
          queue.push(cur);
        } else {
          cur.finish = t;
        }
      }
    }

    const avgTurn =
      jobs.reduce((acc, j) => acc + (j.finish - j.arrival), 0) / jobs.length;
    const avgResp =
      jobs.reduce((acc, j) => acc + (j.firstRun - j.arrival), 0) / jobs.length;

    return { segs, total: t, avgTurn, avgResp };
  }

  function renderClassic() {
    lblArrB.textContent = lateArrival ? 't=10' : 't=0';
    lblArrC.textContent = lateArrival ? 't=10' : 't=0';
    rrQuantumWrap.style.display = currentPolicy === 'RR' ? 'flex' : 'none';

    const q = Number(rrQuantumSel.value) || 10;
    const res = simulateClassic(currentPolicy, lateArrival, q);

    ganttBar.innerHTML = res.segs
      .map(s => {
        const pct = (s.dur / res.total) * 100;
        const label = pct >= 7 ? `${s.id} (${s.dur})` : s.id;
        return `<div class="gantt-seg seg-${s.id}" style="width:${pct}%" title="Proceso ${s.id}: ${s.dur} ms">${label}</div>`;
      })
      .join('');

    metricTurnaround.textContent = `${res.avgTurn.toFixed(1)} ms`;
    metricResponse.textContent = `${res.avgResp.toFixed(1)} ms`;

    const meta = {
      FIFO: {
        type: 'No Preemptivo · Batch',
        cls: 'callout-bar warn',
        msg: '🚛 <strong>Convoy Effect en FIFO:</strong> Como el proceso largo <strong>A (60 ms)</strong> llegó primero, los procesos cortos B y C quedan atrapados esperando atrás como autos detrás de un camión lento.',
      },
      SJF: {
        type: 'No Preemptivo · Batch',
        cls: lateArrival ? 'callout-bar warn' : 'callout-bar success',
        msg: lateArrival
          ? '⚠️ <strong>El límite de SJF:</strong> Como B y C llegaron en <code>t=10</code> y SJF <strong>no desaloja</strong>, A ya había empezado y B y C tienen que esperar igual que en FIFO.'
          : '✅ <strong>SJF al llegar juntos:</strong> Al ejecutar primero a los más cortos (B y C), el <em>Turnaround Time</em> promedio baja drásticamente.',
      },
      STCF: {
        type: 'Preemptivo · Óptimo en Turnaround',
        cls: 'callout-bar success',
        msg: '✂️ <strong>Preemption al rescate (STCF):</strong> Apenas llegan B y C en <code>t=10</code>, como les falta menos tiempo que a A, el scheduler <strong>desaloja a A</strong>, termina B y C rapidísimo y después retoma A.',
      },
      RR: {
        type: 'Preemptivo · Interactivo (xv6)',
        cls: 'callout-bar',
        msg: `⏱️ <strong>Round Robin (Time Slice = ${q} ms):</strong> Todos reciben turnos cortos rotativos. El <strong>Response Time</strong> es excelente (el usuario siente el sistema fluido), aunque el <em>Turnaround</em> empeora porque todos tardan más en terminar. <strong>xv6 usa Round Robin.</strong>`,
      },
    };

    metricType.textContent = meta[currentPolicy].type;
    classicFeedback.className = meta[currentPolicy].cls;
    classicFeedback.innerHTML = meta[currentPolicy].msg;
  }

  policyBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      policyBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentPolicy = btn.dataset.policy;
      renderClassic();
    });
  });

  btnArrSame.addEventListener('click', () => {
    lateArrival = false;
    btnArrSame.classList.add('active');
    btnArrLate.classList.remove('active');
    renderClassic();
  });

  btnArrLate.addEventListener('click', () => {
    lateArrival = true;
    btnArrLate.classList.add('active');
    btnArrSame.classList.remove('active');
    renderClassic();
  });

  rrQuantumSel.addEventListener('change', renderClassic);
  renderClassic();

  // -------------------------------------------------------
  // TAB 2: MLFQ (MULTI-LEVEL FEEDBACK QUEUE)
  // -------------------------------------------------------
  const mlfqQueuesEl = document.getElementById('mlfqQueues');
  const mlfqTickBadge = document.getElementById('mlfqTickBadge');
  const mlfqFeedback = document.getElementById('mlfqFeedback');
  const btnMlfqTick = document.getElementById('btnMlfqTick');
  const btnMlfqAddIO = document.getElementById('btnMlfqAddIO');
  const btnMlfqBoost = document.getElementById('btnMlfqBoost');
  const btnMlfqReset = document.getElementById('btnMlfqReset');

  let mlfqTasks = [];
  let mlfqTurn = 0;
  let ioCounter = 1;
  let lastRanId = null;

  function initMlfq() {
    mlfqTurn = 0;
    ioCounter = 1;
    lastRanId = null;
    mlfqTasks = [
      { id: 'render', name: 'Render 3D (Largo · CPU)', type: 'cpu', q: 2, rem: 99 },
    ];
    mlfqFeedback.className = 'callout-bar';
    mlfqFeedback.innerHTML = `🧠 <strong>Probá esto:</strong> Apretá <strong>"Avanzar 1 turno"</strong> varias veces para ver cómo <code>Render 3D</code> baja de <code>Q2 → Q1 → Q0</code>. Después agregá tareas interactivas (<code>⌨️</code>) para ver cómo siempre le ganan, y usá <strong>Priority Boost</strong> para rescatarlo del <em>Starvation</em>.`;
    renderMlfq();
  }

  function renderMlfq() {
    mlfqTickBadge.textContent = `Turno: ${mlfqTurn}`;
    const levels = [
      { q: 2, name: 'Q2 · Prioridad Alta', sub: 'Entran todos aquí (RR)', cls: 'q-high' },
      { q: 1, name: 'Q1 · Prioridad Media', sub: 'Si agotó su turno en Q2', cls: 'q-mid' },
      { q: 0, name: 'Q0 · Prioridad Baja', sub: 'Procesos largos (CPU-bound)', cls: 'q-low' },
    ];

    mlfqQueuesEl.innerHTML = levels
      .map(lv => {
        const list = mlfqTasks.filter(t => t.q === lv.q);
        const inner = list.length
          ? list
              .map(
                t =>
                  `<div class="mlfq-task ${t.type === 'io' ? 'io-task' : 'cpu-task'} ${
                    t.id === lastRanId ? 'running-now' : ''
                  }">${t.name}${t.type === 'io' ? ` · resta ${t.rem}` : ''}</div>`
              )
              .join('')
          : `<span class="muted" style="font-size:0.8rem;">(cola vacía)</span>`;
        return `
          <div class="mlfq-row ${lv.cls}">
            <div class="mlfq-label">
              <strong>${lv.name}</strong>
              <span>${lv.sub}</span>
            </div>
            <div class="mlfq-tasks">${inner}</div>
          </div>
        `;
      })
      .join('');
  }

  btnMlfqTick.addEventListener('click', () => {
    mlfqTurn++;
    // Pick highest non-empty queue (Rule 1)
    let chosen = null;
    for (let q = 2; q >= 0; q--) {
      const idx = mlfqTasks.findIndex(t => t.q === q);
      if (idx !== -1) {
        chosen = mlfqTasks.splice(idx, 1)[0];
        break;
      }
    }
    if (!chosen) return;
    lastRanId = chosen.id;

    if (chosen.type === 'io') {
      chosen.rem -= 1;
      if (chosen.rem <= 0) {
        mlfqFeedback.className = 'callout-bar success';
        mlfqFeedback.innerHTML = `⌨️ <strong>${chosen.name}</strong> corrió en <code>Q${chosen.q}</code> y terminó rapidísimo sin bajar de prioridad.`;
      } else {
        // Interactive yields before full slice -> stays at same queue
        mlfqTasks.push(chosen);
        mlfqFeedback.className = 'callout-bar';
        mlfqFeedback.innerHTML = `⌨️ <strong>${chosen.name}</strong> cedió la CPU por I/O antes de agotar su turno → se mantiene en <code>Q${chosen.q}</code> (mientras tanto, los procesos en colas más bajas esperan).`;
      }
    } else {
      // CPU-bound uses full time slice -> drops down (Rule 4)
      const oldQ = chosen.q;
      if (chosen.q > 0) chosen.q -= 1;
      mlfqTasks.push(chosen);
      mlfqFeedback.className = oldQ > chosen.q ? 'callout-bar warn' : 'callout-bar';
      mlfqFeedback.innerHTML =
        oldQ > chosen.q
          ? `📉 <strong>Regla 4:</strong> <strong>${chosen.name}</strong> consumió todo su time slice en <code>Q${oldQ}</code> → bajó a <code>Q${chosen.q}</code>.`
          : `⚙️ <strong>${chosen.name}</strong> corrió un turno en <code>Q0</code> (prioridad baja). Si llegan tareas interactivas en Q2, quedará en pausa.`;
    }
    renderMlfq();
  });

  btnMlfqAddIO.addEventListener('click', () => {
    const t = {
      id: `io-${ioCounter}`,
      name: `Teclado/UI #${ioCounter}`,
      type: 'io',
      q: 2, // Rule 3: starts at highest priority
      rem: 2,
    };
    ioCounter++;
    mlfqTasks.push(t);
    mlfqFeedback.className = 'callout-bar success';
    mlfqFeedback.innerHTML = `✨ <strong>Regla 3:</strong> Llegó <strong>${t.name}</strong> y entró directo en <code>Q2 (Alta)</code>. En el próximo turno le gana la CPU a cualquier proceso que esté en Q1 o Q0.`;
    renderMlfq();
  });

  btnMlfqBoost.addEventListener('click', () => {
    mlfqTasks.forEach(t => (t.q = 2));
    lastRanId = null;
    mlfqFeedback.className = 'callout-bar success';
    mlfqFeedback.innerHTML = `🚀 <strong>Priority Boost (Regla 5):</strong> ¡Todos los procesos subieron a <code>Q2</code>! Así se evita el <em>Starvation</em> y los procesos largos vuelven a compartir la CPU en Round Robin.`;
    renderMlfq();
  });

  btnMlfqReset.addEventListener('click', initMlfq);
  initMlfq();

  // -------------------------------------------------------
  // TAB 3: LINUX CFS (VRUNTIME + NICE) & XV6 CONTEXT SWITCH
  // -------------------------------------------------------
  const cfsListEl = document.getElementById('cfsList');
  const cfsFeedback = document.getElementById('cfsFeedback');
  const btnCfsTick = document.getElementById('btnCfsTick');
  const btnCfsRun10 = document.getElementById('btnCfsRun10');
  const btnCfsReset = document.getElementById('btnCfsReset');

  const niceOptions = [
    { label: 'Alta (nice -5 · reloj lento)', weight: 3 },
    { label: 'Normal (nice 0 · reloj normal)', weight: 1 },
    { label: 'Baja (nice +10 · reloj rápido)', weight: 0.4 },
  ];

  let cfsProcs = [];
  let totalCfsTicks = 0;

  function initCfs() {
    totalCfsTicks = 0;
    cfsProcs = [
      { id: 'A', name: 'Proceso A (Audio)', weight: 3, vruntime: 0, cpuTicks: 0 },
      { id: 'B', name: 'Proceso B (Navegador)', weight: 1, vruntime: 0, cpuTicks: 0 },
      { id: 'C', name: 'Proceso C (Backup)', weight: 0.4, vruntime: 0, cpuTicks: 0 },
    ];
    cfsFeedback.className = 'callout-bar';
    cfsFeedback.innerHTML = `⚖️ <strong>Probá esto:</strong> Apretá <strong>"Simular 10 turnos"</strong> y mirá qué pasa: los 3 mantienen un <code>vruntime</code> parecido, pero <strong>Proceso A</strong> (reloj lento) terminó recibiendo mucho más % de CPU real.`;
    renderCfs();
  }

  function stepCfs() {
    // Pick process with smallest vruntime
    let minProc = cfsProcs[0];
    for (const p of cfsProcs) {
      if (p.vruntime < minProc.vruntime) minProc = p;
    }
    minProc.cpuTicks += 1;
    minProc.vruntime += 10 / minProc.weight;
    totalCfsTicks += 1;
    return minProc;
  }

  function renderCfs() {
    const maxV = Math.max(30, ...cfsProcs.map(p => p.vruntime));
    let nextProc = cfsProcs[0];
    for (const p of cfsProcs) {
      if (p.vruntime < nextProc.vruntime) nextProc = p;
    }

    cfsListEl.innerHTML = '';
    cfsProcs.forEach(p => {
      const isNext = p.id === nextProc.id;
      const pctBar = Math.min(100, (p.vruntime / maxV) * 100);
      const cpuPct = totalCfsTicks > 0 ? Math.round((p.cpuTicks / totalCfsTicks) * 100) : 0;

      const row = document.createElement('div');
      row.className = `cfs-row ${isNext ? 'cfs-next' : ''}`;

      const nameBox = document.createElement('div');
      nameBox.innerHTML = `<span class="cfs-name">${p.name}</span><span class="cfs-sub">${
        isNext ? '👉 Próximo en correr' : 'Esperando en RB-Tree'
      }</span>`;

      const sel = document.createElement('select');
      sel.className = 'cfs-nice-sel';
      niceOptions.forEach(opt => {
        const o = document.createElement('option');
        o.value = String(opt.weight);
        o.textContent = opt.label;
        if (opt.weight === p.weight) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => {
        p.weight = Number(sel.value);
        renderCfs();
      });

      const barWrap = document.createElement('div');
      barWrap.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:0.74rem;margin-bottom:4px;font-family:'JetBrains Mono',monospace;">
          <span>vruntime: <strong>${p.vruntime.toFixed(1)}</strong></span>
          <span class="muted">+${(10 / p.weight).toFixed(1)} / turno</span>
        </div>
        <div class="cfs-bar-track"><div class="cfs-bar-fill" style="width:${pctBar}%"></div></div>
      `;

      const stats = document.createElement('div');
      stats.className = 'cfs-stats';
      stats.innerHTML = `<strong>${cpuPct}% CPU</strong><span class="muted">${p.cpuTicks} turnos</span>`;

      row.appendChild(nameBox);
      row.appendChild(sel);
      row.appendChild(barWrap);
      row.appendChild(stats);
      cfsListEl.appendChild(row);
    });
  }

  btnCfsTick.addEventListener('click', () => {
    const ran = stepCfs();
    cfsFeedback.className = 'callout-bar success';
    cfsFeedback.innerHTML = `⚖️ CFS eligió a <strong>${ran.name}</strong> (tenía el menor <code>vruntime</code>). Su reloj virtual avanzó <code>+${(10 / ran.weight).toFixed(1)}</code>.`;
    renderCfs();
  });

  btnCfsRun10.addEventListener('click', () => {
    for (let i = 0; i < 10; i++) stepCfs();
    cfsFeedback.className = 'callout-bar success';
    cfsFeedback.innerHTML = `📊 <strong>Después de ${totalCfsTicks} turnos:</strong> Todos los <code>vruntime</code> están parejos, pero los procesos con <strong>prioridad alta</strong> (reloj más lento) recibieron muchos más turnos reales de CPU.`;
    renderCfs();
  });

  btnCfsReset.addEventListener('click', initCfs);
  initCfs();

  // --- xv6 2-step Context Switch stepper ---
  const ctxNodes = Array.from(document.querySelectorAll('#ctxPipeline .ctx-node'));
  const btnCtxStep = document.getElementById('btnCtxStep');
  let ctxStep = 0;

  btnCtxStep.addEventListener('click', () => {
    ctxStep = (ctxStep + 1) % ctxNodes.length;
    ctxNodes.forEach((n, idx) => n.classList.toggle('active', idx === ctxStep));
  });
}

/* =========================================================
   8. MINI QUIZ
   ========================================================= */
function initQuiz() {
  const quizGrid = document.getElementById('quizGrid');
  const questions = [
    {
      q: '1. Si el Proceso A y el Proceso B usan ambos la dirección virtual 0x1000, ¿pisan los datos del otro?',
      opts: [
        'Sí, porque comparten la misma RAM física.',
        'No, porque cada proceso tiene su propia Tabla de Páginas (apuntada por satp) que mapea 0x1000 a frames físicos distintos.',
        'Solo si no usan la TLB.',
      ],
      correct: 1,
      exp: '¡Exacto! Cada proceso tiene su propia tabla de páginas. Mismas direcciones virtuales pueden apuntar a frames físicos completamente separados.',
    },
    {
      q: '2. ¿Por qué xv6 (RISC-V) usa tablas de páginas de 3 niveles en vez de una sola tabla gigante?',
      opts: [
        'Para ahorrar memoria: solo crea sub-tablas para las zonas que el proceso realmente usa.',
        'Para que el Offset de 4 KB pueda cambiar de tamaño.',
        'Porque las CPU solo pueden leer 3 bytes a la vez.',
      ],
      correct: 0,
      exp: '¡Correcto! Si una tabla de nivel superior tiene V=0, no hace falta reservar en RAM las tablas hijas que cuelgan de ella.',
    },
    {
      q: '3. ¿Qué hace xv6 con la TLB cuando cambia de un proceso a otro (Context Switch)?',
      opts: [
        'Nada, la TLB se comparte entre todos los procesos.',
        'Copia toda la RAM física al disco.',
        'La limpia (TLB Flush con sfence.vma) para que el nuevo proceso no use traducciones del proceso anterior.',
      ],
      correct: 2,
      exp: '¡Muy bien! Si no se vaciara la TLB al cambiar satp, el nuevo proceso podría acceder a los frames del proceso anterior usando entradas viejas.',
    },
    {
      q: '4. ¿Dónde guarda kalloc() la lista de páginas libres (kmem.freelist) para no gastar memoria extra?',
      opts: [
        'En un archivo especial en el disco duro.',
        'Adentro de las propias páginas físicas libres (cada una guarda el puntero a la siguiente).',
        'En la Guard Page del kernel.',
      ],
      correct: 1,
      exp: '¡Brillante! Como esas páginas están libres y no tienen datos de nadie, xv6 guarda un struct run { next } en los primeros bytes de cada página libre.',
    },
    {
      q: '5. En un sistema de archivos FAT, ¿cómo sabe el sistema dónde está el resto de un archivo y qué clusters están libres?',
      opts: [
        'Cada archivo tiene un inodo con 15 punteros y un bitmap separado para el espacio libre.',
        'El Directorio guarda solo el primer cluster, y la Tabla FAT encadena cada cluster con el siguiente hasta EOF; las entradas en 0 marcan los clusters libres.',
        'Todos los archivos deben guardarse siempre en bloques contiguos sin excepciones.',
      ],
      correct: 1,
      exp: '¡Correcto! La Tabla FAT cumple ambas funciones a la vez: funciona como lista enlazada para los archivos (hasta EOF) y como mapa de espacio libre (entradas en 0).',
    },
    {
      q: '6. ¿Cómo hace el scheduler CFS de Linux para darle más CPU a un proceso con mayor prioridad (nice negativo)?',
      opts: [
        'Bloquea para siempre a los procesos de menor prioridad.',
        'Hace que el reloj virtual (vruntime) del proceso prioritario avance más lento, por lo que CFS lo elige más seguido.',
        'Le asigna siempre el mismo tiempo fijo que a todos los demás.',
      ],
      correct: 1,
      exp: '¡Exacto! CFS siempre elige al proceso con menor vruntime. Al hacer que el vruntime de un proceso con más peso crezca más lento, queda más veces "atrás" y recibe más CPU de forma justa.',
    },
  ];

  quizGrid.innerHTML = '';
  questions.forEach((item, qIdx) => {
    const card = document.createElement('div');
    card.className = 'quiz-card';

    const title = document.createElement('p');
    title.className = 'quiz-q';
    title.textContent = item.q;

    const optsWrap = document.createElement('div');
    optsWrap.className = 'quiz-opts';

    const exp = document.createElement('div');
    exp.className = 'quiz-exp';
    exp.textContent = item.exp;

    item.opts.forEach((optText, oIdx) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt';
      btn.textContent = optText;
      btn.addEventListener('click', () => {
        const siblings = optsWrap.querySelectorAll('.quiz-opt');
        siblings.forEach((s, idx) => {
          s.disabled = true;
          if (idx === item.correct) s.classList.add('correct');
          else if (idx === oIdx && oIdx !== item.correct) s.classList.add('wrong');
        });
        exp.classList.add('show');
      });
      optsWrap.appendChild(btn);
    });

    card.appendChild(title);
    card.appendChild(optsWrap);
    card.appendChild(exp);
    quizGrid.appendChild(card);
  });
}
