document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("page-canvas");
  const rightSidebar = document.getElementById("right-sidebar");
  const stylePanel = document.getElementById("style-panel");
  const deleteButton = document.getElementById("delete-item");
  const htmlCode = document.getElementById("html-code");
  const cssCode = document.getElementById("css-code");
  const copyButtons = document.querySelectorAll(".copy-btn");
  const elementSettings = document.getElementById("element-settings");
  const rowSettings = document.getElementById("row-settings");
  const rowMinHeightInput = document.getElementById("row-min-height");
  const carouselSettings = document.getElementById("carousel-settings");
  const carouselSlidesList = document.getElementById("carousel-slides-list");
  const addSlideBtn = document.getElementById("add-slide-btn");
  const previewBtn = document.getElementById("preview-btn");

  // Carousel Settings Elements
  const carouselAutoplayInput = document.getElementById("carousel-autoplay");
  const carouselDurationInput = document.getElementById("carousel-duration");

  // Image Upload Elements
  const imageSrcContainer = document.getElementById("image-src-container");
  const uploadImageBtn = document.getElementById("upload-image-btn");
  const imageUploadInput = document.getElementById("image-upload-input");

  const styleInputs = {
    textContent: document.getElementById("text-content"),
    imageSrc: document.getElementById("image-src"),
    fontSize: document.getElementById("font-size"),
    color: document.getElementById("color"),
    bgColor: document.getElementById("bg-color"),
    padding: document.getElementById("padding"),
    margin: document.getElementById("margin"),
    borderRadius: document.getElementById("border-radius"),
    width: document.getElementById("width"),
    height: document.getElementById("height"),
  };
  const alignmentControls = document.getElementById("alignment-controls");
  const alignmentButtons = alignmentControls.querySelectorAll("button");

  let selectedItem = null;
  let draggedItem = null;
  const placeholder = document.createElement("div");
  placeholder.className = "drag-over-placeholder";

  const removeCanvasPlaceholder = () => {
    const p = canvas.querySelector(":scope > .placeholder");
    if (p) p.remove();
  };

  // 1. DRAG AND DROP INITIALIZATION
  const initializeDraggables = () => {
    const draggables = rightSidebar.querySelectorAll('[draggable="true"]');
    draggables.forEach((item) => {
      item.addEventListener("dragstart", handleDragStart);
      item.addEventListener("dragend", handleDragEnd);
    });
  };

  const handleDragStart = (e) => {
    draggedItem = e.target;
    setTimeout(() => e.target.classList.add("dragging"), 0);
  };

  const handleDragEnd = (e) => {
    e.target.classList.remove("dragging");
    draggedItem = null;
    placeholder.remove();
    document
      .querySelectorAll(".drag-over")
      .forEach((el) => el.classList.remove("drag-over"));
    generateCode();
  };

  const initializeDropzones = (container) => {
    container.addEventListener("dragover", handleDragOver);
    container.addEventListener("dragenter", (e) => e.preventDefault());
    container.addEventListener("dragleave", handleDragLeave);
    container.addEventListener("drop", handleDrop);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!draggedItem) return;

    const dropzone = e.currentTarget;
    const dragType = draggedItem.dataset.type;

    if (dragType === "layout" && dropzone.id === "page-canvas") {
      placeholder.classList.remove("vertical");
      const afterElement = getDragAfterElement(
        dropzone,
        e.clientY,
        ".layout-row"
      );
      dropzone.insertBefore(placeholder, afterElement);
    } else if (
      (dragType === "element" ||
        draggedItem.parentElement?.classList.contains("element-row")) &&
      dropzone.classList.contains("layout-column")
    ) {
      dropzone.classList.add("drag-over");

      const closestRowInfo = getClosestElementRow(dropzone, e.clientY);

      if (closestRowInfo.isVertical || !closestRowInfo.element) {
        placeholder.classList.remove("vertical");
        if (closestRowInfo.element) {
          const rect = closestRowInfo.element.getBoundingClientRect();
          const isAfter = e.clientY > rect.top + rect.height / 2;
          dropzone.insertBefore(
            placeholder,
            isAfter
              ? closestRowInfo.element.nextSibling
              : closestRowInfo.element
          );
        } else {
          dropzone.appendChild(placeholder);
        }
      } else {
        placeholder.classList.add("vertical");
        const targetRow = closestRowInfo.element;
        const afterElement = getDragAfterElementHorizontal(
          targetRow,
          e.clientX,
          '[draggable="true"]'
        );
        targetRow.insertBefore(placeholder, afterElement);
      }
    }
  };

  const getClosestElementRow = (container, y) => {
    const rows = [...container.querySelectorAll(":scope > .element-row")];
    if (rows.length === 0) return { element: null, isVertical: true };

    const closest = rows.reduce(
      (closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
          return { offset: offset, element: child };
        } else {
          return closest;
        }
      },
      { offset: Number.NEGATIVE_INFINITY }
    );

    if (!closest.element) {
      const lastRow = rows[rows.length - 1];
      const box = lastRow.getBoundingClientRect();
      return { element: lastRow, isVertical: y > box.bottom };
    }

    const box = closest.element.getBoundingClientRect();
    const deadZone = box.height * 0.25; // 25% at top and bottom for new row
    const isVertical = y < box.top + deadZone || y > box.bottom - deadZone;

    return { element: closest.element, isVertical };
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    e.currentTarget.classList.remove("drag-over");
    if (placeholder.parentElement === e.currentTarget) {
      placeholder.remove();
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggedItem || !placeholder.parentElement) return;

    const dropzone = e.currentTarget;
    const dragType = draggedItem.dataset.type;

    if (dragType === "layout" && dropzone.id === "page-canvas") {
      createLayoutRow(draggedItem.dataset.layout, dropzone);
    } else if (
      dragType === "element" &&
      dropzone.classList.contains("layout-column")
    ) {
      const newElement = createElement(draggedItem.dataset.element, dropzone);
      if (!newElement) return;
      placeDroppedElement(newElement);
      selectItem(newElement);
    } else if (
      draggedItem.parentElement?.classList.contains("element-row") &&
      dropzone.classList.contains("layout-column")
    ) {
      const sourceRow = draggedItem.parentElement;
      placeDroppedElement(draggedItem);
      if (sourceRow && sourceRow.children.length === 0) {
        sourceRow.remove();
      }
    }

    handleDragEnd({ target: draggedItem });
  };

  const placeDroppedElement = (element) => {
    if (placeholder.classList.contains("vertical")) {
      placeholder.parentElement.insertBefore(element, placeholder);
    } else {
      const newRow = document.createElement("div");
      newRow.className = "element-row";
      newRow.appendChild(element);
      placeholder.parentElement.insertBefore(newRow, placeholder);
    }
  };

  const getDragAfterElement = (container, y, selector) => {
    const draggableElements = [
      ...container.querySelectorAll(`:scope > ${selector}:not(.dragging)`),
    ];
    return draggableElements.reduce(
      (closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
          return { offset: offset, element: child };
        } else {
          return closest;
        }
      },
      { offset: Number.NEGATIVE_INFINITY }
    ).element;
  };

  const getDragAfterElementHorizontal = (container, x, selector) => {
    const draggableElements = [
      ...container.querySelectorAll(`:scope > ${selector}:not(.dragging)`),
    ];
    return draggableElements.reduce(
      (closest, child) => {
        const box = child.getBoundingClientRect();
        // RTL: x is smaller for elements to the right
        const offset = x - box.left - box.width / 2;
        if (offset > 0 && offset < closest.offset) {
          // Find the smallest positive offset
          return { offset: offset, element: child };
        } else {
          return closest;
        }
      },
      { offset: Number.POSITIVE_INFINITY }
    ).element;
  };

  // 2. ELEMENT AND LAYOUT CREATION
  const createLayoutRow = (layout, container) => {
    removeCanvasPlaceholder();
    const row = document.createElement("div");
    row.className = "layout-row";

    const flexValues = layout.split("-").map(Number);
    flexValues.forEach((flex) => {
      const col = document.createElement("div");
      col.className = "layout-column";
      col.style.flex = flex;
      initializeDropzones(col);
      row.appendChild(col);
    });

    container.insertBefore(row, placeholder);
  };

  const createElement = (elementType) => {
    let newElement;
    switch (elementType) {
      case "h1":
        newElement = document.createElement("h1");
        newElement.textContent = "تیتر جدید";
        break;
      case "p":
        newElement = document.createElement("p");
        newElement.textContent = "این یک پاراگراف نمونه است.";
        break;
      case "button":
        newElement = document.createElement("button");
        newElement.textContent = "کلیک کنید";
        break;
      case "img":
        newElement = document.createElement("img");
        newElement.src = "https://via.placeholder.com/150";
        newElement.alt = "تصویر";
        newElement.style.width = "100px";
        break;
      case "carousel":
        newElement = document.createElement("div");
        newElement.className = "carousel-container";
        newElement.dataset.autoplay = "true";
        newElement.dataset.duration = "3";

        const slides = document.createElement("div");
        slides.className = "carousel-slides";

        const defaultUrls = [
          "https://via.placeholder.com/400x200?text=Slide_1",
          "https://via.placeholder.com/400x200?text=Slide_2",
        ];

        defaultUrls.forEach((url) => {
          const item = document.createElement("div");
          item.className = "carousel-item";
          const img = document.createElement("img");
          img.src = url.trim();
          img.alt = "Carousel Image";
          item.appendChild(img);
          slides.appendChild(item);
        });

        newElement.appendChild(slides);

        const prevButton = document.createElement("button");
        prevButton.className = "carousel-prev";
        prevButton.innerHTML = "&#10095;"; 

        const nextButton = document.createElement("button");
        nextButton.className = "carousel-next";
        nextButton.innerHTML = "&#10094;"; 

        newElement.appendChild(prevButton);
        newElement.appendChild(nextButton);
        break;
      case "div":
        newElement = document.createElement("div");
        newElement.style.padding = "10px";
        newElement.style.border = "1px dashed #ccc";
        newElement.style.minHeight = "50px";
        break;
      case "a":
        newElement = document.createElement("a");
        newElement.href = "#";
        newElement.textContent = "لینک نمونه";
        break;
      case "input":
        newElement = document.createElement("input");
        newElement.type = "text";
        newElement.placeholder = "مقدار ورودی";
        break;
      case "textarea":
        newElement = document.createElement("textarea");
        newElement.placeholder = "ناحیه متنی";
        break;
      default:
        return null;
    }

    newElement.id = `el-${Date.now()}`;
    newElement.draggable = true;

    newElement.addEventListener("dragstart", (e) => {
      e.stopPropagation();
      handleDragStart(e);
    });
    newElement.addEventListener("dragend", (e) => {
      e.stopPropagation();
      handleDragEnd(e);
    });

    return newElement;
  };

  // 3. SELECTION, STYLING AND RESIZING
  const selectItem = (el) => {
    if (selectedItem) {
      selectedItem.classList.remove("selected");
      const handles = selectedItem.querySelectorAll(
        ".resize-handle-y, .resize-handle-x"
      );
      handles.forEach((h) => h.remove());
    }
    selectedItem = el;
    if (selectedItem) {
      selectedItem.classList.add("selected");
      stylePanel.style.display = "block";

      // Hide all settings sections first, then show the relevant ones
      elementSettings.style.display = "none";
      rowSettings.style.display = "none";
      carouselSettings.style.display = "none";

      if (selectedItem.classList.contains("layout-row")) {
        makeRowResizable(selectedItem);
        updateStylePanelForRow();
        deleteButton.textContent = "حذف بخش";
      } else if (selectedItem.id.startsWith("el-")) {
        // Generic element logic
        makeElementResizable(selectedItem);
        makeElementHeightResizable(selectedItem);
        updateStylePanelForElement();
        deleteButton.textContent = "حذف المان";

        if (selectedItem.classList.contains("carousel-container")) {
          // Carousel specific logic
          updateStylePanelForCarousel();
          deleteButton.textContent = "حذف اسلایدر";
        }
      }
    } else {
      stylePanel.style.display = "none";
    }
    generateCode();
  };

  canvas.addEventListener("click", (e) => {
    e.stopPropagation();
    const target = e.target;

    if (
      target.classList.contains("page-canvas") ||
      target.classList.contains("layout-column")
    ) {
      selectItem(null);
      return;
    }

    if (
      target.classList.contains("resize-handle-y") ||
      target.classList.contains("resize-handle-x")
    )
      return;

    const carousel = target.closest(".carousel-container");
    if (carousel) {
      selectItem(carousel);
      return;
    }

    const element = target.closest('[id^="el-"]');
    if (element) {
      selectItem(element);
      return;
    }

    const row = target.closest(".layout-row");
    if (row) {
      selectItem(row);
      return;
    }

    selectItem(null);
  });

  function makeRowResizable(row) {
    const handle = document.createElement("div");
    handle.className = "resize-handle-y";
    row.appendChild(handle);

    handle.addEventListener("mousedown", initDrag, false);
    let startY, startHeight;

    function initDrag(e) {
      e.preventDefault();
      e.stopPropagation();
      startY = e.clientY;
      startHeight = parseInt(
        document.defaultView.getComputedStyle(row).height,
        10
      );
      document.documentElement.addEventListener("mousemove", doDrag, false);
      document.documentElement.addEventListener("mouseup", stopDrag, false);
    }

    function doDrag(e) {
      const newHeight = startHeight + e.clientY - startY;
      const finalHeight = Math.max(40, newHeight);
      row.style.minHeight = `${finalHeight}px`;
      if (selectedItem === row) {
        // Live update the input
        rowMinHeightInput.value = finalHeight;
      }
    }

    function stopDrag() {
      document.documentElement.removeEventListener("mousemove", doDrag, false);
      document.documentElement.removeEventListener("mouseup", stopDrag, false);
      generateCode();
    }
  }

  function makeElementHeightResizable(element) {
    // Removed condition to allow all elements to be resizable by height
    const handle = document.createElement("div");
    handle.className = "resize-handle-y";
    element.appendChild(handle);

    handle.addEventListener("mousedown", initDrag, false);
    let startY, startHeight;

    function initDrag(e) {
      e.preventDefault();
      e.stopPropagation();
      startY = e.clientY;
      startHeight = parseInt(
        document.defaultView.getComputedStyle(element).height,
        10
      );
      document.documentElement.addEventListener("mousemove", doDrag, false);
      document.documentElement.addEventListener("mouseup", stopDrag, false);
    }

    function doDrag(e) {
      const newHeight = startHeight + e.clientY - startY;
      const finalHeight = Math.max(20, newHeight);
      element.style.height = `${finalHeight}px`;
      if (selectedItem === element) {
        styleInputs.height.value = `${finalHeight}px`;
      }
    }

    function stopDrag() {
      document.documentElement.removeEventListener("mousemove", doDrag, false);
      document.documentElement.removeEventListener("mouseup", stopDrag, false);
      generateCode();
    }
  }

  function makeElementResizable(element) {
    const handle = document.createElement("div");
    handle.className = "resize-handle-x";
    element.appendChild(handle);

    handle.addEventListener("mousedown", initDrag, false);
    let startX, startWidth;

    function initDrag(e) {
      e.preventDefault();
      e.stopPropagation();
      startX = e.clientX;
      startWidth = parseInt(
        document.defaultView.getComputedStyle(element).width,
        10
      );
      document.documentElement.addEventListener("mousemove", doDrag, false);
      document.documentElement.addEventListener("mouseup", stopDrag, false);
    }

    function doDrag(e) {
      // RTL: drag right to decrease width
      const newWidth = startWidth - (e.clientX - startX);
      element.style.flex = `0 0 ${Math.max(20, newWidth)}px`;
      styleInputs.width.value = `${Math.max(20, newWidth)}px`;
    }

    function stopDrag() {
      document.documentElement.removeEventListener("mousemove", doDrag, false);
      document.documentElement.removeEventListener("mouseup", stopDrag, false);
      updateAlignmentControls();
      generateCode();
    }
  }

  uploadImageBtn.addEventListener("click", () => {
    imageUploadInput.click();
  });

  imageUploadInput.addEventListener("change", (e) => {
    if (
      selectedItem &&
      selectedItem.tagName === "IMG" &&
      e.target.files &&
      e.target.files[0]
    ) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (readEvent) => {
        selectedItem.src = readEvent.target.result;
        styleInputs.imageSrc.value = `(${file.name})`;
        generateCode();
      };
      reader.readAsDataURL(file);
    }
  });

  const updateStylePanelForElement = () => {
    if (!selectedItem) return;

    elementSettings.style.display = "block";

    const computedStyle = getComputedStyle(selectedItem);
    styleInputs.textContent.value = selectedItem.textContent || "";
    styleInputs.imageSrc.value = selectedItem.src?.startsWith("data:image")
      ? "(تصویر آپلود شده)"
      : selectedItem.src || "";
    styleInputs.fontSize.value = parseInt(computedStyle.fontSize, 10) || "";
    styleInputs.color.value = rgbToHex(computedStyle.color);
    styleInputs.bgColor.value = rgbToHex(computedStyle.backgroundColor);
    styleInputs.padding.value = selectedItem.style.padding || "";
    styleInputs.margin.value = selectedItem.style.margin || "";
    styleInputs.borderRadius.value =
      parseInt(computedStyle.borderRadius, 10) || 0;
    styleInputs.width.value =
      selectedItem.style.flexBasis || selectedItem.style.width || "";
    styleInputs.height.value = selectedItem.style.height || "";

    const isImage = selectedItem.tagName === "IMG";
    const nonTextContentElements = ["IMG", "INPUT", "TEXTAREA"];
    const isNonTextContent =
      nonTextContentElements.includes(selectedItem.tagName) ||
      selectedItem.classList.contains("carousel-container");

    document.querySelector('label[for="text-content"]').style.display =
      isNonTextContent ? "none" : "block";
    styleInputs.textContent.style.display = isNonTextContent ? "none" : "block";

    imageSrcContainer.style.display = isImage ? "block" : "none";

    updateAlignmentControls();
  };

  const updateStylePanelForRow = () => {
    if (!selectedItem || !selectedItem.classList.contains("layout-row")) return;

    rowSettings.style.display = "block";
    rowMinHeightInput.value = parseInt(selectedItem.style.minHeight, 10) || "";
  };

  const updateStylePanelForCarousel = () => {
    if (!selectedItem || !selectedItem.classList.contains("carousel-container"))
      return;

    carouselSettings.style.display = "block";
    carouselSlidesList.innerHTML = "";

    const autoplay = selectedItem.dataset.autoplay === "true";
    const duration = selectedItem.dataset.duration || "3";
    carouselAutoplayInput.checked = autoplay;
    carouselDurationInput.value = parseInt(duration, 10);

    const slideImages = selectedItem.querySelectorAll(".carousel-item img");
    slideImages.forEach((img, index) => {
      const editorDiv = document.createElement("div");
      editorDiv.className = "carousel-slide-editor";

      const inputGroup = document.createElement("div");
      inputGroup.className = "input-group";

      const input = document.createElement("input");
      input.type = "text";
      input.value = img.src.startsWith("data:image")
        ? "(تصویر آپلود شده)"
        : img.src;
      input.placeholder = "آدرس تصویر...";
      input.addEventListener("input", () => {
        if (input.value) img.src = input.value;
        generateCode();
      });

      const uploadBtn = document.createElement("button");
      uploadBtn.className = "upload-btn";
      uploadBtn.textContent = "آپلود";

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fileInput.style.display = "none";

      uploadBtn.addEventListener("click", () => fileInput.click());

      fileInput.addEventListener("change", (e) => {
        if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (readEvent) => {
            img.src = readEvent.target.result;
            input.value = `(${file.name})`;
            generateCode();
          };
          reader.readAsDataURL(file);
        }
      });

      const removeBtn = document.createElement("button");
      removeBtn.className = "remove-slide-btn";
      removeBtn.innerHTML = "&times;";
      removeBtn.addEventListener("click", () => {
        const slideItems = selectedItem.querySelectorAll(".carousel-item");
        if (slideItems.length <= 1) {
          alert("اسلایدر باید حداقل یک تصویر داشته باشد.");
          return;
        }
        if (slideItems[index]) {
          slideItems[index].remove();
          updateStylePanelForCarousel();
          generateCode();
        }
      });

      inputGroup.appendChild(input);
      inputGroup.appendChild(uploadBtn);
      editorDiv.appendChild(inputGroup);
      editorDiv.appendChild(fileInput); // Keep it in the DOM
      editorDiv.appendChild(removeBtn);
      carouselSlidesList.appendChild(editorDiv);
    });
  };

  addSlideBtn.addEventListener("click", () => {
    if (!selectedItem || !selectedItem.classList.contains("carousel-container"))
      return;

    const slidesContainer = selectedItem.querySelector(".carousel-slides");
    const newSrc = `https://via.placeholder.com/400x200?text=Slide_${
      slidesContainer.children.length + 1
    }`;

    const item = document.createElement("div");
    item.className = "carousel-item";
    const img = document.createElement("img");
    img.src = newSrc;
    img.alt = "Carousel Image";
    item.appendChild(img);
    slidesContainer.appendChild(item);

    updateStylePanelForCarousel();
    generateCode();
  });

  carouselAutoplayInput.addEventListener("change", (e) => {
    if (selectedItem && selectedItem.classList.contains("carousel-container")) {
      selectedItem.dataset.autoplay = e.target.checked;
      generateCode();
    }
  });

  carouselDurationInput.addEventListener("input", (e) => {
    if (selectedItem && selectedItem.classList.contains("carousel-container")) {
      selectedItem.dataset.duration = e.target.value;
      generateCode();
    }
  });

  const updateAlignmentControls = () => {
    const hasCustomWidth =
      selectedItem.style.flexBasis || selectedItem.style.width;
    alignmentControls.style.display = hasCustomWidth ? "block" : "none";

    alignmentButtons.forEach((btn) => btn.classList.remove("active"));
    const marginLeft = selectedItem.style.marginLeft;
    const marginRight = selectedItem.style.marginRight;
    if (marginLeft === "auto" && marginRight === "auto") {
      alignmentControls
        .querySelector('[data-align="center"]')
        .classList.add("active");
    } else if (marginLeft === "auto") {
      // RTL: margin-left: auto is align=end (left)
      alignmentControls
        .querySelector('[data-align="end"]')
        .classList.add("active");
    } else if (marginRight === "auto") {
      // RTL: margin-right: auto is align=start (right)
      alignmentControls
        .querySelector('[data-align="start"]')
        .classList.add("active");
    }
  };

  Object.keys(styleInputs).forEach((key) => {
    styleInputs[key].addEventListener("input", (e) => {
      if (!selectedItem) return;
      const value = e.target.value;
      const canHaveText = !["IMG", "INPUT", "TEXTAREA"].includes(
        selectedItem.tagName
      );

      switch (key) {
        case "textContent":
          if (canHaveText) selectedItem.textContent = value;
          break;
        case "imageSrc":
          if (selectedItem.tagName === "IMG" && !value.startsWith("("))
            selectedItem.src = value;
          break;
        case "fontSize":
          selectedItem.style.fontSize = `${value}px`;
          break;
        case "color":
          selectedItem.style.color = value;
          break;
        case "bgColor":
          selectedItem.style.backgroundColor = value;
          break;
        case "padding":
          selectedItem.style.padding = value;
          break;
        case "margin":
          selectedItem.style.margin = value;
          break;
        case "borderRadius":
          selectedItem.style.borderRadius = `${value}px`;
          break;
        case "width":
          selectedItem.style.flex = `0 0 ${value}`;
          updateAlignmentControls();
          break;
        case "height":
          selectedItem.style.height = value;
          break;
      }
      generateCode();
    });
  });

  rowMinHeightInput.addEventListener("input", (e) => {
    if (selectedItem && selectedItem.classList.contains("layout-row")) {
      const value = e.target.value;
      selectedItem.style.minHeight = value ? `${value}px` : "";
      generateCode();
    }
  });

  alignmentButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (!selectedItem) return;
      const align = button.dataset.align;

      // Reset margins before applying new ones
      selectedItem.style.marginLeft = "";
      selectedItem.style.marginRight = "";

      // RTL context: start is right, end is left
      switch (align) {
        case "start":
          selectedItem.style.marginRight = "0";
          selectedItem.style.marginLeft = "auto";
          break;
        case "center":
          selectedItem.style.marginLeft = "auto";
          selectedItem.style.marginRight = "auto";
          break;
        case "end":
          selectedItem.style.marginLeft = "0";
          selectedItem.style.marginRight = "auto";
          break;
      }
      updateAlignmentControls();
      generateCode();
    });
  });

  deleteButton.addEventListener("click", () => {
    if (selectedItem) {
      if (selectedItem.classList.contains("layout-row")) {
        selectedItem.remove();
      } else {
        const parentRow = selectedItem.parentElement;
        selectedItem.remove();
        if (
          parentRow &&
          parentRow.classList.contains("element-row") &&
          parentRow.children.length === 0
        ) {
          parentRow.remove();
        }
      }
      selectItem(null);
    }
  });

  // 4. CODE GENERATION
  const generateCode = () => {
    const canvasClone = canvas.cloneNode(true);
    canvasClone
      .querySelectorAll(
        ".placeholder, .drag-over-placeholder, .selected, .dragging, .drag-over, .resize-handle-y, .resize-handle-x"
      )
      .forEach((el) => el.remove());

    let cssString = `/* General Layout Styles */\n.layout-row {\n    display: flex;\n    gap: 1.5rem;\n    align-items: flex-start;\n}\n\n.layout-column {\n    flex: 1;\n    display: flex;\n    flex-direction: column;\n    gap: 1.5rem;\n}\n\n.element-row {\n    display: flex;\n    gap: 1.5rem;\n    align-items: flex-start;\n    width: 100%;\n}\n\n`;

    canvas.querySelectorAll(".layout-row").forEach((row, index) => {
      const rowClass = `layout-row-${index + 1}`;
      const cloneRow = canvasClone.querySelectorAll(".layout-row")[index];
      if (cloneRow) cloneRow.classList.add(rowClass);
      if (row.style.minHeight) {
        cssString += `.${rowClass} {\n    min-height: ${row.style.minHeight};\n}\n`;
      }
    });

    canvas.querySelectorAll(".layout-column").forEach((col, index) => {
      const colClass = `col-${index + 1}`;
      const cloneCol = canvasClone.querySelectorAll(".layout-column")[index];
      if (cloneCol) cloneCol.classList.add(colClass);
      if (col.style.flex) {
        cssString += `.${colClass} {\n    flex: ${col.style.flex};\n}\n`;
      }
    });

    cssString += `\n/* Element Specific Styles */\n`;
    canvas.querySelectorAll('[id^="el-"]').forEach((el) => {
      if (el.style.cssText) {
        let styleText = el.style.cssText;
        if (el.style.flexBasis) {
          styleText = styleText
            .replace(/flex-grow:.*?;/, "")
            .replace(/flex-shrink:.*?;/, "");
          styleText = styleText.replace(
            /flex-basis:.*?;/,
            `flex: 0 0 ${el.style.flexBasis};`
          );
        }
        cssString += `#${el.id} {\n`;
        cssString += `    ${styleText.replace(/; /g, ";\n    ")}\n`;
        cssString += `}\n\n`;
      }
    });

    const carousels = canvasClone.querySelectorAll(".carousel-container");
    let carouselScript = "";

    if (carousels.length > 0) {
      cssString += `
/* Carousel Styles */
.carousel-container {
    position: relative;
    width: 100%;
    overflow: hidden;
}
.carousel-slides {
    display: flex;
    transition: transform 0.5s ease-in-out;
}
.carousel-item {
    min-width: 100%;
    box-sizing: border-box;
}
.carousel-item img {
    width: 100%;
    display: block;
    object-fit: cover;
}
.carousel-prev, .carousel-next {
    cursor: pointer;
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: auto;
    padding: 16px;
    color: white;
    font-weight: bold;
    font-size: 20px;
    background-color: rgba(0,0,0,0.5);
    border: none;
    user-select: none;
    transition: background-color 0.3s ease;
    z-index: 2;
}
.carousel-prev:hover, .carousel-next:hover {
    background-color: rgba(0,0,0,0.8);
}
.carousel-next { /* RTL */
    left: 0;
    border-radius: 0 3px 3px 0;
}
.carousel-prev { /* RTL */
    right: 0;
    border-radius: 3px 0 0 3px;
}
`;
      carouselScript = `
<script>
    function initCarousel(carouselId) {
        const carousel = document.getElementById(carouselId);
        if (!carousel) return;

        const slides = carousel.querySelector('.carousel-slides');
        const prevButton = carousel.querySelector('.carousel-prev');
        const nextButton = carousel.querySelector('.carousel-next');
        const items = carousel.querySelectorAll('.carousel-item');
        if (!slides || !prevButton || !nextButton || items.length === 0) return;

        let currentIndex = 0;
        const totalItems = items.length;
        let slideInterval;

        const autoplay = carousel.dataset.autoplay === 'true';
        const duration = (parseInt(carousel.dataset.duration, 10) || 3) * 1000;

        function updateCarousel() {
            // In an RTL context with display:flex, items are laid out right-to-left.
            // To show the 'next' item (which is visually to the left), we need to translate left (negative).
            slides.style.transform = \`translateX(\${currentIndex * -100}%)\`;
        }

        function showNext() {
            currentIndex = (currentIndex + 1) % totalItems;
            updateCarousel();
        }

        function showPrev() {
            currentIndex = (currentIndex - 1 + totalItems) % totalItems;
            updateCarousel();
        }

        function startAutoplay() {
            if (autoplay) {
                stopAutoplay();
                slideInterval = setInterval(showNext, duration);
            }
        }

        function stopAutoplay() {
            clearInterval(slideInterval);
        }

        nextButton.addEventListener('click', () => {
            showNext();
            stopAutoplay();
            startAutoplay();
        });

        prevButton.addEventListener('click', () => {
            showPrev();
            stopAutoplay();
            startAutoplay();
        });

        carousel.addEventListener('mouseenter', stopAutoplay);
        carousel.addEventListener('mouseleave', startAutoplay);

        updateCarousel();
        startAutoplay();
    }
    
    document.addEventListener('DOMContentLoaded', () => {
`;
      carousels.forEach((carousel) => {
        carouselScript += `        initCarousel('${carousel.id}');\n`;
      });
      carouselScript += `    });
<\/script>
`;
    }

    canvasClone.querySelectorAll("*").forEach((el) => {
      el.classList.remove("selected", "dragging", "drag-over");
      el.removeAttribute("draggable");
      el.removeAttribute("style");
    });

    const finalHtml = canvasClone.innerHTML + carouselScript;
    htmlCode.value =
      typeof html_beautify === "function"
        ? html_beautify(finalHtml, { indent_size: 2, extra_liners: [] })
        : finalHtml;

    cssCode.value = cssString.trim();
  };

  // 5. UTILITIES
  previewBtn.addEventListener("click", () => {
    const html = htmlCode.value;
    const css = cssCode.value;
    const previewDoc = `
            <!DOCTYPE html>
            <html lang="fa" dir="rtl">
            <head>
                <meta charset="UTF-8">
                <title>پیش‌نمایش</title>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 2rem; }
                    ${css}
                </style>
            </head>
            <body>
                ${html}
            </body>
            </html>
        `;
    const previewWindow = window.open("", "_blank");
    previewWindow.document.write(previewDoc);
    previewWindow.document.close();
  });

  copyButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const textarea = document.getElementById(btn.dataset.target);
      textarea.select();
      document.execCommand("copy");
      const originalText = btn.textContent;
      btn.textContent = "کپی شد!";
      setTimeout(() => {
        btn.textContent = originalText;
      }, 1500);
    });
  });

  const rgbToHex = (rgb) => {
    if (!rgb || rgb.indexOf("rgb") === -1 || rgb === "rgba(0, 0, 0, 0)")
      return "#ffffff";
    const match = rgb.match(/\d+/g);
    if (!match) return "#ffffff";
    const [r, g, b] = match.map(Number);
    return (
      "#" +
      ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()
    );
  };

  const beautifierScript = document.createElement("script");
  beautifierScript.src =
    "https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.14.7/beautify-html.min.js";
  beautifierScript.onload = generateCode;
  document.body.appendChild(beautifierScript);

  initializeDraggables();
  initializeDropzones(canvas);
});
