const canvas = document.querySelector('#drawing-canvas');
const context = canvas.getContext('2d');
const toolButtons = [...document.querySelectorAll('.tool-button')];
const clearButton = document.querySelector('#clear-button');
const exportButton = document.querySelector('#export-button');

const shapes = [];
const dragThreshold = 3;
let selectedShape = 'rectangle';
let firstPoint = null;
let previewPoint = null;
let dragState = null;

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();

  return {
    x: (event.clientX - bounds.left - canvas.clientLeft) * (canvas.width / canvas.clientWidth),
    y: (event.clientY - bounds.top - canvas.clientTop) * (canvas.height / canvas.clientHeight),
  };
}

function getEquilateralTriangleVertices(center, vertex) {
  const radius = Math.hypot(vertex.x - center.x, vertex.y - center.y);
  const firstAngle = Math.atan2(vertex.y - center.y, vertex.x - center.x);

  return [0, 1, 2].map((index) => {
    const angle = firstAngle + (index * Math.PI * 2) / 3;

    return {
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    };
  });
}

function traceShape(ctx, { type, start, end }) {
  ctx.beginPath();

  if (type === 'rectangle') {
    ctx.rect(
      Math.min(start.x, end.x),
      Math.min(start.y, end.y),
      Math.abs(end.x - start.x),
      Math.abs(end.y - start.y),
    );
  } else if (type === 'circle') {
    const radius = Math.hypot(end.x - start.x, end.y - start.y);
    ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
  } else if (type === 'triangle') {
    const vertices = getEquilateralTriangleVertices(start, end);
    ctx.moveTo(vertices[0].x, vertices[0].y);
    ctx.lineTo(vertices[1].x, vertices[1].y);
    ctx.lineTo(vertices[2].x, vertices[2].y);
    ctx.closePath();
  } else if (type === 'line') {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
  }
}

function drawShape(
  ctx,
  shape,
  { preview = false, strokeStyle, lineWidth = 2 } = {},
) {
  ctx.save();
  ctx.strokeStyle = strokeStyle ?? (preview ? '#2563eb' : '#0f172a');
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';

  if (shape.type === 'line') {
    ctx.lineCap = 'round';
  }

  if (preview) {
    ctx.setLineDash([8, 6]);
  }

  traceShape(ctx, shape);
  ctx.stroke();
  ctx.restore();
}

function drawFirstPointMarker({ x, y }) {
  context.save();
  context.fillStyle = '#2563eb';
  context.strokeStyle = '#2563eb';
  context.lineWidth = 2;

  context.beginPath();
  context.arc(x, y, 4, 0, Math.PI * 2);
  context.fill();

  context.beginPath();
  context.moveTo(x - 9, y);
  context.lineTo(x - 6, y);
  context.moveTo(x + 6, y);
  context.lineTo(x + 9, y);
  context.moveTo(x, y - 9);
  context.lineTo(x, y - 6);
  context.moveTo(x, y + 6);
  context.lineTo(x, y + 9);
  context.stroke();

  context.restore();
}

function redraw() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  for (const shape of shapes) {
    drawShape(context, shape);
  }

  if (dragState?.isDragging) {
    drawShape(
      context,
      {
        type: selectedShape,
        start: dragState.startPoint,
        end: dragState.currentPoint,
      },
      { preview: true },
    );
    drawFirstPointMarker(dragState.startPoint);
  } else if (firstPoint !== null) {
    if (previewPoint !== null) {
      drawShape(
        context,
        { type: selectedShape, start: firstPoint, end: previewPoint },
        { preview: true },
      );
    }

    drawFirstPointMarker(firstPoint);
  }
}

function selectShape(shape) {
  selectedShape = shape;
  firstPoint = null;
  previewPoint = null;
  dragState = null;

  for (const button of toolButtons) {
    const isSelected = button.dataset.shape === shape;
    button.classList.toggle('is-active', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  }

  redraw();
}

function drawToolIcons() {
  const iconShapes = {
    rectangle: {
      start: { x: 7, y: 7 },
      end: { x: 41, y: 25 },
    },
    circle: {
      start: { x: 24, y: 16 },
      end: { x: 39, y: 16 },
    },
    triangle: {
      start: { x: 24, y: 18 },
      end: { x: 24, y: 4 },
    },
    line: {
      start: { x: 7, y: 25 },
      end: { x: 41, y: 7 },
    },
  };

  for (const icon of document.querySelectorAll('.tool-icon')) {
    const type = icon.dataset.shapeIcon;
    const iconContext = icon.getContext('2d');

    drawShape(
      iconContext,
      { type, ...iconShapes[type] },
      { strokeStyle: '#334155', lineWidth: 1.5 },
    );
  }
}

function clearDrawing() {
  shapes.length = 0;
  firstPoint = null;
  previewPoint = null;
  dragState = null;
  redraw();
}

function createExportDataUrl() {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;

  const exportContext = exportCanvas.getContext('2d');
  exportContext.fillStyle = '#ffffff';
  exportContext.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

  for (const shape of shapes) {
    drawShape(exportContext, shape);
  }

  return exportCanvas.toDataURL('image/png');
}

let exportLabelTimer;

function setExportLabel(label, restoreAfterDelay = false) {
  clearTimeout(exportLabelTimer);
  exportButton.textContent = label;

  if (restoreAfterDelay) {
    exportLabelTimer = setTimeout(() => {
      exportButton.textContent = 'Export PNG';
    }, 1500);
  }
}

for (const button of toolButtons) {
  button.addEventListener('click', () => selectShape(button.dataset.shape));
}

clearButton.addEventListener('click', clearDrawing);

exportButton.addEventListener('click', async () => {
  exportButton.disabled = true;
  setExportLabel('Saving…');

  try {
    const result = await window.drawingApp.exportPng(createExportDataUrl());

    if (result.canceled) {
      setExportLabel('Export PNG');
    } else {
      setExportLabel('Saved!', true);
    }
  } catch (error) {
    console.error('PNG export failed:', error);
    setExportLabel('Export failed', true);
  } finally {
    exportButton.disabled = false;
  }
});

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) {
    return;
  }

  const point = getCanvasPoint(event);
  const hasPendingPoint = firstPoint !== null;

  canvas.setPointerCapture(event.pointerId);

  dragState = {
    pointerId: event.pointerId,
    originPoint: point,
    startPoint: hasPendingPoint ? firstPoint : point,
    currentPoint: point,
    isDragging: false,
  };

  if (hasPendingPoint) {
    previewPoint = point;
    redraw();
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (dragState === null) {
    if (firstPoint !== null) {
      previewPoint = getCanvasPoint(event);
      redraw();
    }

    return;
  }

  if (dragState.pointerId !== event.pointerId) {
    return;
  }

  const point = getCanvasPoint(event);
  const distance = Math.hypot(
    point.x - dragState.originPoint.x,
    point.y - dragState.originPoint.y,
  );

  dragState.currentPoint = point;
  dragState.isDragging ||= distance >= dragThreshold;

  if (dragState.isDragging || firstPoint !== null) {
    previewPoint = point;
    redraw();
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (dragState?.pointerId !== event.pointerId) {
    return;
  }

  const point = getCanvasPoint(event);
  const completedDrag = dragState;
  dragState = null;

  if (completedDrag.isDragging) {
    shapes.push({
      type: selectedShape,
      start: completedDrag.startPoint,
      end: point,
    });
    firstPoint = null;
  } else if (firstPoint === null) {
    firstPoint = point;
  } else {
    shapes.push({ type: selectedShape, start: firstPoint, end: point });
    firstPoint = null;
  }

  previewPoint = null;
  redraw();
});

canvas.addEventListener('pointercancel', (event) => {
  if (dragState?.pointerId === event.pointerId) {
    dragState = null;
    previewPoint = null;
    redraw();
  }
});

drawToolIcons();
