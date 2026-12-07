const nutrients = ['kcal', 'p', 'c', 'f'];
const mealTypes = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Otro'];
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const foodCatalog = () => [...S.foods, ...commonFoods, ...surveyFoods];
const foodPageSize = 20;

function mealOptions() {
  return mealTypes.map(meal => `<option>${meal}</option>`).join('');
}

function nutritionView() {
  const saved = S.foods.map((food, index) => `<div class="item">
    <span>${esc(food.name)} · ${fmt(food.kcal)} kcal por ${fmt(food.portion)} ${esc(food.unit || 'g')}</span>
    <button onclick="del('foods', S.foods[${index}].id)">Eliminar</button>
  </div>`).join('');
  return `<section>
    <h2>Registrar alimento</h2>
    <label for="foodSearch">Buscar alimento</label>
    <input id="foodSearch" type="search" placeholder="Palta, huevo, pollo…" oninput="showFoods()">
    <label for="foodFilter">Mostrar</label>
    <select id="foodFilter" onchange="showFoods()">
      <option value="all">Todos</option><option value="favorites">Favoritos</option><option value="recent">Recientes</option>
    </select>
    <div id="foodResults">${foodResults()}</div>
    <small>Los valores del catálogo son orientativos.</small>
    <form id="mealForm" hidden onsubmit="logMeal(event)">
      <h3 id="chosenFood"></h3>
      <button id="favorite" type="button" onclick="toggleFavorite()">Guardar en favoritos</button>
      ${field('amount', 'Cantidad', 'number', 1)}
      <label for="amountUnit">Unidad</label>
      <select id="amountUnit"></select>
      <label for="meal">Comida</label><select id="meal">${mealOptions()}</select>
      <output id="nutritionPreview" aria-live="polite"></output>
      <button id="mealSubmit" class="primary">Registrar</button>
      <button type="button" onclick="render()">Cancelar</button>
    </form>
    <div id="mealList">${daily('meals').map((entry, index) => `<div class="item">
      <span>${esc(entry.name)} · ${fmt(entry.kcal)} kcal · ${esc(entry.meal)}</span>
      <div><button onclick="editMeal(${index})">Editar</button>
      <button onclick="del('meals', daily('meals')[${index}].id)">Eliminar</button></div>
    </div>`).join('')}</div>
    <details><summary>Repetir una comida</summary>
      ${field('repeatDate', 'Fecha de la comida original', 'date', offsetDate(date(), -1))}
      <label for="repeatType">Comida</label><select id="repeatType">${mealOptions()}</select>
      <button class="primary" onclick="repeatMeal()">Copiar a la fecha de registro</button>
    </details>
  </section><section>
    <h2>Nuevo producto</h2>
    <label for="barcodePhoto">Foto del código de barras</label>
    <input id="barcodePhoto" type="file" accept="image/*" capture="environment" onchange="scanBarcode(this)">
    <label for="barcode">Código de barras</label>
    <input id="barcode" type="text" inputmode="numeric" autocomplete="off">
    <button type="button" onclick="lookupProduct()">Buscar código</button>
    <p id="barcodeStatus" role="status"></p>
    <label for="labelPhoto">Foto de la tabla nutricional</label>
    <input id="labelPhoto" type="file" accept="image/*" capture="environment" onchange="readLabel(this)">
    <div id="labelColumns" hidden>
      <label for="labelColumn">Columna de la foto</label>
      <select id="labelColumn" onchange="applyLabelColumn(this.value)">
        <option value="">Elegir columna</option>
        <option value="0">Izquierda</option><option value="1">Derecha</option>
      </select>
    </div>
    <p id="labelStatus" role="status"></p>
    <form id="productForm" onsubmit="saveProduct(event)">
      ${field('name', 'Nombre del producto', 'text')}
      <div class="grid">${fieldGroup('portion', 'Cantidad de referencia')}
        <div><label for="productUnit">Unidad de referencia</label>
        <select id="productUnit"><option value="g">g</option><option value="ml">ml</option></select></div>
      </div>
      <small>Usá la misma referencia para las calorías y los macros.</small>
      <div class="grid">${fieldGroup('kcal', 'Calorías (kcal)')}${fieldGroup('p', 'Proteínas (g)')}
      ${fieldGroup('c', 'Carbohidratos (g)')}${fieldGroup('f', 'Grasas totales (g)')}</div>
      <button class="primary">Guardar producto</button>
    </form>
    ${saved}
  </section>`;
}

function fieldGroup(id, label) {
  return `<div>${field(id, label)}</div>`;
}

function foodResults(query = '', filter = 'all', limit = foodPageSize) {
  const search = normalize(query).trim();
  if (!search && filter === 'all') return '<p>Buscá entre 1.000 alimentos y preparaciones.</p>';
  const catalog = foodCatalog();
  const available = new Map(catalog.map((food, index) => [food.id, {food, index}]));
  const recent = [...new Set(S.meals.slice().reverse().map(entry => entry.foodId))];
  const ids = filter === 'favorites' ? (S.settings.favoriteFoods || []) : recent;
  const entries = filter === 'all' ? [...available.values()] : ids.map(id => available.get(id)).filter(Boolean);
  const words = search ? search.split(/\s+/) : [];
  const matches = entries.flatMap(entry => {
    const name = normalize(entry.food.name);
    const aliases = normalize(entry.food.sourceName || '');
    if (!words.every(word => name.includes(word) || aliases.includes(word))) return [];
    const rank = !search || name === search ? 0 : name.startsWith(search) ? 1 :
      words.every(word => name.includes(word)) ? 2 : 3;
    return [{...entry, rank}];
  }).sort((a, b) => a.rank - b.rank);
  if (!matches.length) return '<p>Sin alimentos para mostrar.</p>';
  const results = matches.slice(0, limit).map(({food, index}) => `<button type="button" class="food-option"
    onclick="selectFood(foodCatalog()[${index}])">${esc(food.name)}</button>`).join('');
  const more = matches.length > limit ? `<p>Mostrando ${limit} de ${matches.length}.
    <button type="button" onclick="showFoods(${limit + foodPageSize}, true)">Ver más</button></p>` : '';
  return results + more;
}

function showFoods(limit = foodPageSize, focusNext = false) {
  const container = $('foodResults');
  const previousCount = container.querySelectorAll('.food-option').length;
  container.innerHTML = foodResults(val('foodSearch'), val('foodFilter'), limit);
  if (focusNext) container.querySelectorAll('.food-option')[previousCount]?.focus();
}

function selectFood(food, entry) {
  const form = $('mealForm');
  form.hidden = false;
  $('chosenFood').textContent = food.name;
  $('mealSubmit').textContent = entry ? 'Guardar cambios' : 'Registrar';
  $('amountUnit').innerHTML = `<option value="serving">Porciones de ${fmt(food.portion)} ${esc(food.unit || 'g')}</option>
    <option value="measure">${food.unit === 'ml' ? 'Mililitros' : 'Gramos'}</option>`;
  $('amountUnit').value = entry?.amountUnit || (food.id?.startsWith('common-') ? 'measure' : 'serving');
  $('amount').value = entry?.amount ?? entry?.quantity ?? ($('amountUnit').value === 'measure' ? food.portion : 1);
  $('meal').value = entry?.meal || mealTypes[0];
  form.food = food;
  form.entry = entry;
  form.oninput = updatePreview;
  form.onsubmit = logMeal;
  updateFavorite();
  updatePreview();
  form.scrollIntoView({block: 'nearest'});
}

function mealRatio(food, amount, unit) {
  return unit === 'measure' ? amount / food.portion : amount;
}

function updatePreview() {
  const {food} = $('mealForm');
  const ratio = mealRatio(food, n('amount'), val('amountUnit'));
  $('nutritionPreview').textContent = `${fmt(food.kcal * ratio)} kcal · ${fmt(food.p * ratio)} g proteína · ${fmt(food.c * ratio)} g carbohidratos · ${fmt(food.f * ratio)} g grasas`;
}

function updateFavorite() {
  const {food} = $('mealForm');
  const button = $('favorite');
  button.hidden = !foodCatalog().some(item => item.id === food.id);
  button.textContent = S.settings.favoriteFoods?.includes(food.id) ? 'Quitar de favoritos' : 'Guardar en favoritos';
}

function toggleFavorite() {
  const {food, entry} = $('mealForm');
  const favorites = new Set(S.settings.favoriteFoods || []);
  if (favorites.has(food.id)) favorites.delete(food.id);
  else favorites.add(food.id);
  S.settings.favoriteFoods = [...favorites];
  showFoods();
  updateFavorite();
  save(() => {});
}

function editMeal(index) {
  const entry = daily('meals')[index];
  const ratio = entry.quantity || 1;
  const food = entry.foodSnapshot || {
    id: entry.foodId, name: entry.name, portion: foodCatalog().find(item => item.id === entry.foodId)?.portion || 1,
    ...Object.fromEntries(nutrients.map(key => [key, entry[key] / ratio]))
  };
  selectFood(food, entry);
}

function logMeal(event) {
  event.preventDefault();
  const {food, entry} = event.currentTarget;
  const amount = n('amount');
  const amountUnit = val('amountUnit');
  if (!food || amount <= 0) return alert('Ingresá una cantidad mayor que cero.');
  const quantity = mealRatio(food, amount, amountUnit);
  const record = {
    name: food.name, foodId: food.id, meal: val('meal'), quantity, amount, amountUnit,
    foodSnapshot: food, ...Object.fromEntries(nutrients.map(key => [key, food[key] * quantity]))
  };
  if (!entry) return add('meals', record);
  Object.assign(entry, record);
  save();
}

function offsetDate(day, offset) {
  if (!day) return '';
  const stamp = new Date(day + 'T12:00:00Z');
  stamp.setUTCDate(stamp.getUTCDate() + offset);
  return stamp.toISOString().slice(0, 10);
}

function repeatMeal() {
  const from = val('repeatDate');
  const meal = val('repeatType');
  if (!from || !date() || from === date()) return alert('Elegí otra fecha de origen.');
  const entries = S.meals.filter(entry => entry.date === from && entry.meal === meal);
  if (!entries.length) return alert('No hay alimentos registrados para esa comida.');
  if (!confirm(`¿Copiar ${entries.length} alimento(s) a ${date()}?`)) return;
  S.meals.push(...entries.map(entry => ({...entry, id: uid(), date: date()})));
  save();
}

function weeklySummary() {
  const end = date() || today();
  const start = offsetDate(end, -6);
  const days = [...new Set(S.meals.map(entry => entry.date))].filter(day => day >= start && day <= end);
  const average = key => days.reduce((sum, day) => sum + totals(day)[key], 0) / days.length;
  const weights = S.weights.filter(entry => entry.date >= start && entry.date <= end)
    .map(entry => ({date: entry.date, v: entry.kg}));
  return `<section><h2>Últimos 7 días</h2><small>${start} al ${end}</small>
    <p>Comidas registradas en ${days.length} de 7 días.</p>
    ${days.length ? `<p>Promedio por día con registros · ${fmt(average('kcal'))} kcal · ${fmt(average('p'))} g de proteína</p>` : ''}
    <h3>Peso</h3>${chart(weights, 'kg')}</section>`;
}

function saveProduct(event) {
  event.preventDefault();
  const name = val('name').trim();
  const barcode = val('barcode').trim();
  if (!name || n('portion') <= 0 || nutrients.some(key => val(key) === '' || n(key) < 0)) {
    return alert('Completá el nombre, la referencia, las calorías y los tres macros. Usá 0 si la etiqueta indica cero.');
  }
  if (barcode && !/^\d{8,14}$/.test(barcode)) return alert('Revisá el código de barras.');
  if (barcode && S.foods.some(food => food.barcode === barcode)) return alert('Ese producto ya está guardado.');
  const food = {id: uid(), date: date(), name, barcode, portion: n('portion'), unit: val('productUnit'),
    ...Object.fromEntries(nutrients.map(key => [key, n(key)]))};
  S.foods.push(food);
  save(() => { render(); selectFood(food); });
}
