const INITIAL_ROWS = 6;

const format = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  if (Number.isInteger(n)) return String(n);
  return Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(2);
};

function makeSlider(control, onChange) {
  const wrap = document.createElement("label");
  wrap.className = "slider-field";

  const name = document.createElement("span");
  name.textContent = control.label;

  const output = document.createElement("output");
  output.textContent = format(control.value);

  const input = document.createElement("input");
  input.type = "range";
  input.min = String(control.min);
  input.max = String(control.max);
  input.step = String(control.step ?? 0.01);
  input.value = String(control.value);

  input.addEventListener("input", () => {
    output.textContent = format(input.value);
    onChange(control.key, Number(input.value));
  });

  wrap.append(name, output, input);
  return { wrap, inputs: [input], outputs: [output] };
}

function makeVector(control, onChange) {
  const wrap = document.createElement("div");
  wrap.className = "vector-field";

  const name = document.createElement("span");
  name.textContent = control.label;
  wrap.appendChild(name);

  const row = document.createElement("div");
  row.className = "vector-row";
  const inputs = [];

  control.value.forEach((component, index) => {
    const input = document.createElement("input");
    input.type = "number";
    input.step = "0.01";
    input.value = String(component);
    input.addEventListener("input", () => {
      const next = inputs.map((item) => Number(item.value) || 0);
      onChange(control.key, next);
    });
    inputs.push(input);
    row.appendChild(input);
  });

  wrap.appendChild(row);
  return { wrap, inputs, outputs: [] };
}

function groupControls(controls) {
  const groups = [];
  for (const control of controls) {
    const name = control.group ?? "Shader";
    let group = groups[groups.length - 1];
    if (!group || group.name !== name) {
      group = { name, controls: [] };
      groups.push(group);
    }
    group.controls.push(control);
  }
  return groups;
}

/**
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {HTMLButtonElement} [options.resetButton]
 * @param {Array<object>} options.controls
 * @param {(key:string, value:number|number[])=>void} options.onChange
 * @param {()=>void} [options.onReset]
 */
export function mountShaderPanel({ container, resetButton, controls, onChange, onReset }) {
  if (!container) return null;
  const fields = new Map();
  container.textContent = "";
  let rows = 0;

  const search = document.createElement("input");
  search.type = "search";
  search.className = "shader-search-input";
  search.placeholder = "Filter uniforms";
  const searchWrap = document.createElement("label");
  searchWrap.className = "shader-search";
  searchWrap.appendChild(search);
  container.appendChild(searchWrap);

  const entries = [];

  for (const group of groupControls(controls)) {
    const details = document.createElement("details");
    details.className = "slider-group";
    details.open = rows < INITIAL_ROWS;

    const summary = document.createElement("summary");
    summary.textContent = `${group.name} (${group.controls.length})`;
    details.appendChild(summary);

    for (const control of group.controls) {
      const field = control.kind === "vector" ? makeVector(control, onChange) : makeSlider(control, onChange);
      fields.set(control.key, field);
      details.appendChild(field.wrap);
      rows += 1;
    }

    entries.push({
      details,
      labels: group.controls.map((control) => String(control.label ?? "").toLowerCase()),
    });
    container.appendChild(details);
  }

  search.addEventListener("input", () => {
    const query = search.value.trim().toLowerCase();
    for (const entry of entries) {
      const hit = !query || entry.labels.some((label) => label.includes(query));
      entry.details.hidden = !hit;
      if (hit && query) entry.details.open = true;
    }
  });

  const sync = (key, value) => {
    const field = fields.get(key);
    if (!field) return;
    if (Array.isArray(value)) {
      field.inputs.forEach((input, index) => (input.value = String(value[index] ?? 0)));
      return;
    }
    field.inputs[0].value = String(value);
    if (field.outputs[0]) field.outputs[0].textContent = format(value);
  };

  const syncAll = (values) => {
    for (const key of Object.keys(values)) {
      if (values[key] == null) continue;
      sync(key, values[key]);
    }
  };

  if (resetButton) {
    resetButton.hidden = false;
    resetButton.onclick = () => onReset?.();
  }

  return { sync, syncAll, count: fields.size };
}
