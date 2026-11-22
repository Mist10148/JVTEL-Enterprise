export function makeSkeleton(count, layout, heading) {
  const skeleton = document.createElement('div');
  skeleton.className = 'skeleton-layout skeleton-' + layout;
  skeleton.setAttribute('aria-hidden', 'true');

  if (heading) {
    const title = document.createElement('span');
    title.className = 'skeleton-bar skeleton-heading';
    skeleton.append(title);
  }

  for (let index = 0; index < count; index++) {
    const block = document.createElement('div');
    block.className = 'skeleton-block';
    for (let line = 0; line < 3; line++) {
      const bar = document.createElement('span');
      bar.className = 'skeleton-bar';
      block.append(bar);
    }
    skeleton.append(block);
  }
  return skeleton;
}

export function showListSkeleton(list, status, count, label, photos = false) {
  status.classList.add('sr-only');
  status.textContent = label;
  list.setAttribute('aria-busy', 'true');
  const skeleton = makeSkeleton(count, 'list');
  if (photos) skeleton.classList.add('skeleton-photos');
  list.replaceChildren(skeleton);
}

export function clearListSkeleton(list, status) {
  list.removeAttribute('aria-busy');
  status.classList.remove('sr-only');
}
