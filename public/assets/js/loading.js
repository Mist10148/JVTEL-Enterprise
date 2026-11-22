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
