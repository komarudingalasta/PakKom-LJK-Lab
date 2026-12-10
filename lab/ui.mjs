export const $ = id => document.getElementById(id);

export function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function button(text, run, className) {
  const element = node('button', text, className);
  element.type = 'button';
  element.onclick = async () => {
    if (element.disabled) return;
    element.disabled = true;
    try {
      await run();
    } catch (error) {
      $('status').textContent = error.message;
    } finally {
      element.disabled = false;
    }
  };
  return element;
}

export function number(value, min, max, label) {
  const field = node('input');
  Object.assign(field, {type: 'number', value, min, max, step: 'any'});
  field.setAttribute('aria-label', label);
  return field;
}

export function picker(accept, multiple, run) {
  const field = node('input');
  Object.assign(field, {type: 'file', accept, multiple});
  field.setAttribute('aria-label', accept === 'image/*' ? 'Pilih gambar' : 'Pilih berkas');
  field.onchange = async () => {
    const files = [...field.files];
    field.value = '';
    if (!files.length) return;
    try {
      await run(files);
    } catch (error) {
      $('status').textContent = error.message;
    }
  };
  return field;
}

export function select(options, label) {
  const field = node('select');
  for (const [value, name] of options) field.add(new Option(name, value));
  field.setAttribute('aria-label', label);
  return field;
}
