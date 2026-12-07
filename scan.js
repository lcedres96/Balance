const scannerScripts = new Map();
const barcodeLibrary = './vendor/zxing.min.js';
const ocrLibrary = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
let labelChoices = [];

function loadScanner(url) {
  if (!scannerScripts.has(url)) {
    const pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      if (url === ocrLibrary) {
      script.crossOrigin = 'anonymous';
      script.integrity = 'sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED';
    }
    script.src = url;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error('No se pudo descargar el lector'));
      };
      document.head.append(script);
    });
    scannerScripts.set(url, pending);
    pending.catch(() => scannerScripts.delete(url));
  }
  return scannerScripts.get(url);
}

async function scanBarcode(input) {
  const file = input.files[0];
  if (!file) return;
  const status = $('barcodeStatus');
  status.textContent = 'Leyendo código…';
  const image = URL.createObjectURL(file);
  try {
    let code;
    if ('BarcodeDetector' in window) {
      try {
        const detector = new BarcodeDetector();
        const bitmap = await createImageBitmap(file);
        try {
          const matches = await detector.detect(bitmap);
          code = matches.find(match => /^\d{8,14}$/.test(match.rawValue))?.rawValue;
        } finally {
          bitmap.close();
        }
      } catch {
        // Use the JavaScript decoder when the platform detector is unavailable.
      }
    }
    if (!code) {
      await loadScanner(barcodeLibrary);
      const reader = new ZXing.BrowserMultiFormatReader();
      try {
        code = (await reader.decodeFromImageUrl(image)).getText();
      } finally {
        reader.reset();
      }
    }
    if (!/^\d{8,14}$/.test(code)) throw Error('Formato desconocido');
    if (!input.isConnected || input.files[0] !== file) return;
    $('barcode').value = code;
    await lookupProduct();
  } catch {
    if (input.isConnected && input.files[0] === file) {
      status.textContent = 'No se pudo leer el código. Probá otra foto o escribí los números.';
    }
  } finally {
    URL.revokeObjectURL(image);
  }
}

async function lookupProduct() {
  const input = $('barcode');
  const code = input.value.trim();
  const status = $('barcodeStatus');
  if (!/^\d{8,14}$/.test(code)) {
    status.textContent = 'Ingresá los números del código de barras.';
    return;
  }
  const local = S.foods.find(food => food.barcode === code);
  if (local) {
    status.textContent = 'Producto guardado: ' + local.name;
    selectFood(local);
    return;
  }
  const form = $('productForm');
  const original = Object.fromEntries(['name', 'portion', 'productUnit', ...nutrients]
    .map(key => [key, $(key).value]));
  status.textContent = 'Buscando en Open Food Facts…';
  try {
    const response = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code +
      '.json?fields=product_name,product_name_es,nutriments', {signal: AbortSignal.timeout(12000)});
    const {product} = await response.json();
    if (!product) throw Error('Sin producto');
    if (!form.isConnected || input.value.trim() !== code) return;
    const expected = (key, value) => {
      if ($(key).value === original[key] && value != null && value !== '') $(key).value = value;
    };
    expected('name', product.product_name_es || product.product_name);
    if (!form.labelApplied && ['portion', 'productUnit', ...nutrients].every(key => $(key).value === original[key])) {
      $('portion').value = 100;
      $('productUnit').value = 'g';
      const source = product.nutriments || {};
      for (const [key, remote] of [['kcal', 'energy-kcal'], ['p', 'proteins'], ['c', 'carbohydrates'], ['f', 'fat']]) {
        $(key).value = source[remote + '_100g'] ?? '';
      }
    }
    status.textContent = 'Encontrado en Open Food Facts. Confirmá la unidad y los valores con la etiqueta.';
  } catch {
    if (form.isConnected && input.value.trim() === code) {
      status.textContent = 'Código conservado. Fotografíá la tabla nutricional para completar el producto.';
    }
  }
}

function parseLabel(text) {
  const lines = normalize(text).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const number = '(\\d+(?:[.,]\\d+)?)';
  const referencePattern = new RegExp(number + '\\s*(ml|g)\\b', 'g');
  const rules = {
    kcal: /^(?:valor\s+)?(?:energetic[oa]|energia|calorias|energy|calories)\b[:\s]*/,
    p: /^(?:proteinas?|protein)\b[:\s]*/,
    c: /^(?:carbohidratos?|hidratos de carbono|carbohydrates?|total carbohydrate)\b[:\s]*/,
    f: /^(?:grasas?(?:\s+totales)?|lipidos|total fat|fat)\b[:\s]*/
  };
  const excluded = /^(?:saturad|trans\b|monoinsatur|poliinsatur|de las cuales|de los cuales|azucares)/;
  const reads = {};
  for (const [key, rule] of Object.entries(rules)) {
    const row = lines.find(line => rule.test(line) && !excluded.test(line.replace(rule, '')));
    if (!row) continue;
    const tail = row.replace(rule, '');
    if (/[<≤]/.test(tail)) continue;
    const units = key === 'kcal' ? 'kcal' : 'g';
    const explicit = [...tail.matchAll(new RegExp(number + '\\s*' + units + '\\b', 'g'))];
    if (explicit.length) {
      reads[key] = explicit.map(match => Number(match[1].replace(',', '.')));
    } else if (!/kj\b|%/.test(tail) && new RegExp('^' + number + '(?:\\s+' + number + ')?$').test(tail)) {
      reads[key] = tail.split(/\s+/).map(value => Number(value.replace(',', '.')));
    }
  }
  const headers = lines.filter(line => /porcion|serving|100\s*(?:g|ml)\b/.test(line));
  const serving = headers.find(line => /porcion|serving/.test(line) && !/100\s*(?:g|ml).*(?:porcion|serving)/.test(line));
  const servingRef = serving && [...serving.matchAll(referencePattern)].find(match => Number(match[1]) !== 100);
  const combined = headers.find(line => /100\s*(?:g|ml)\b/.test(line) && /porcion|serving/.test(line));
  const count = Math.max(combined ? 2 : 1, ...Object.values(reads).map(values => values.length));
  let references = [];
  if (combined) {
    const hundred = [...combined.matchAll(referencePattern)].find(match => Number(match[1]) === 100);
    references = hundred.index < combined.search(/porcion|serving/) ? [hundred, servingRef] : [servingRef, hundred];
  } else if (count === 1) {
    const header = headers.find(line => /100\s*(?:g|ml)\b/.test(line));
    const hundred = header && [...header.matchAll(referencePattern)].find(match => Number(match[1]) === 100);
    references = [hundred && !servingRef ? hundred : !hundred ? servingRef : undefined];
  }
  return Array.from({length: Math.min(count, 2)}, (_, index) => {
    const reference = references[index];
    return {
      portion: reference ? Number(reference[1].replace(',', '.')) : '',
      unit: reference?.[2],
      values: Object.fromEntries(nutrients.map(key => [key, reads[key]?.length === count ? reads[key][index] : '']))
    };
  });
}

function applyLabelColumn(index) {
  if (index === '') return;
  const column = labelChoices[Number(index)];
  const form = $('productForm');
  form.labelApplied = true;
  $('portion').value = column.portion;
  if (column.unit) $('productUnit').value = column.unit;
  for (const [key, value] of Object.entries(column.values)) $(key).value = value;
  const missing = ['portion', ...nutrients].filter(key => $(key).value === '');
  $('labelStatus').textContent = missing.length
    ? 'Completá los campos vacíos y verificá la unidad y los valores con la foto.'
    : 'Revisá los valores y la referencia antes de guardar.';
}

async function readLabel(input) {
  const file = input.files[0];
  if (!file) return;
  const status = $('labelStatus');
  const current = () => input.isConnected && input.files[0] === file;
  $('labelColumns').hidden = true;
  status.textContent = 'Preparando el lector. La primera vez requiere conexión…';
  let worker;
  try {
    await loadScanner(ocrLibrary);
    worker = await Tesseract.createWorker('spa+eng', 1, {logger: progress => {
      if (current() && progress.status === 'recognizing text') status.textContent = 'Leyendo tabla nutricional…';
    }});
    const {data} = await worker.recognize(file);
    if (!current()) return;
    labelChoices = parseLabel(data.text);
    if (labelChoices.length > 1) {
      $('labelColumns').hidden = false;
      $('labelColumn').value = '';
      status.textContent = 'Elegí la columna de la foto que querés usar.';
    } else if (Object.values(labelChoices[0].values).some(value => value !== '')) {
      applyLabelColumn(0);
    } else {
      status.textContent = 'No se pudieron leer los valores. Probá una foto más nítida o completalos a mano.';
    }
  } catch {
    if (current()) status.textContent = 'No se pudo leer la foto. Probá de nuevo con conexión o completá los valores a mano.';
  } finally {
    if (worker) await worker.terminate();
  }
}
