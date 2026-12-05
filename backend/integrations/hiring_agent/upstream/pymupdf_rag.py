from dataclasses import dataclass

@dataclass
class Parameters:
    pass


def refine_boxes(boxes, enlarge=0):
    delta = (-enlarge, -enlarge, enlarge, enlarge)
    new_rects = []
    prects = boxes[:]

    while prects:
        r = +prects[0] + delta
        repeat = True
        while repeat:
            repeat = False
            for i in range(len(prects) - 1, 0, -1):
                if r.intersects(prects[i].irect):
                    r |= prects[i]
                    del prects[i]
                    repeat = True
        new_rects.append(r)
        del prects[0]

    new_rects = sorted(set(new_rects), key=lambda r: (r.x0, r.y0))
    return new_rects


def is_significant(box, paths):
    if box.width > box.height:
        d = box.width * 0.025
    else:
        d = box.height * 0.025
    nbox = box + (d, d, -d, -d)
    my_paths = [p for p in paths if p["rect"] in box and p["rect"] != box]
    widths = set(round(p["rect"].width) for p in my_paths) | {round(box.width)}
    heights = set(round(p["rect"].height) for p in my_paths) | {round(box.height)}
    if len(widths) == 1 or len(heights) == 1:
        return False
    for p in my_paths:
        rect = p["rect"]
        if (
            not (rect & nbox).is_empty and not p["rect"].is_empty
        ):
            return True
        if (
            1
            and rect.y0 == rect.y1
            and nbox.y0 <= rect.y0 <= nbox.y1
            and rect.x0 < nbox.x1
            and rect.x1 > nbox.x0
        ):
            pass
        if (
            1
            and rect.x0 == rect.x1
            and nbox.x0 <= rect.x0 <= nbox.x1
            and rect.y0 < nbox.y1
            and rect.y1 > nbox.y0
        ):
            pass
    return False


def to_json(*args, **kwargs):
    raise NotImplementedError(
        "Function 'to_json' is only available in PyMuPDF-Layout mode"
    )


def to_text(*args, **kwargs):
    raise NotImplementedError(
        "Function 'to_text' is only available in PyMuPDF-Layout mode"
    )


def to_markdown(
    doc,
    *,
    pages=None,
    hdr_info=None,
    write_images=False,
    embed_images=False,
    ignore_images=False,
    ignore_graphics=False,
    detect_bg_color=True,
    image_path="",
    image_format="png",
    image_size_limit=0.05,
    filename=None,
    force_text=True,
    page_chunks=False,
    page_separators=False,
    margins=0,
    dpi=150,
    page_width=612,
    page_height=None,
    table_strategy="lines_strict",
    graphics_limit=None,
    fontsize_limit=3,
    ignore_code=False,
    extract_words=False,
    show_progress=False,
    use_glyphs=False,
    ignore_alpha=False,
    **kwargs,
) -> str:
    if kwargs.keys():
        print(f"Warning - arguments ignored in legacy mode: {set(kwargs.keys())}.")

    if write_images is False and embed_images is False and force_text is False:
        raise ValueError("Images and text on images cannot both be suppressed.")
    if embed_images is True:
        write_images = False
        image_path = ""
    if not 0 <= image_size_limit < 1:
        raise ValueError("'image_size_limit' must be non-negative and less than 1.")
    DPI = dpi
    IGNORE_CODE = ignore_code
    IMG_EXTENSION = image_format
    EXTRACT_WORDS = extract_words
    if EXTRACT_WORDS is True:
        page_chunks = True
        ignore_code = True
    IMG_PATH = image_path
    if IMG_PATH and write_images is True and not os.path.exists(IMG_PATH):
        os.mkdir(IMG_PATH)

    if not isinstance(doc, pymupdf.Document):
        doc = pymupdf.open(doc)

    FILENAME = doc.name if filename is None else filename
    GRAPHICS_LIMIT = graphics_limit
    FONTSIZE_LIMIT = fontsize_limit
    IGNORE_IMAGES = ignore_images
    IGNORE_GRAPHICS = ignore_graphics
    DETECT_BG_COLOR = detect_bg_color
    if doc.is_form_pdf or (doc.is_pdf and doc.has_annots()):
        doc.bake()

    if doc.is_reflowable:
        if hasattr(page_height, "__float__"):
            doc.layout(width=page_width, height=page_height)
        else:
            doc.layout(width=page_width, height=792)
            page_count = doc.page_count
            height = 792 * page_count
            doc.layout(width=page_width, height=height)

    if pages is None:
        pages = list(range(doc.page_count))

    if hasattr(margins, "__float__"):
        margins = [margins] * 4
    if len(margins) == 2:
        margins = (0, margins[0], 0, margins[1])
    if len(margins) != 4:
        raise ValueError("margins must be one, two or four floats")
    elif not all(hasattr(m, "__float__") for m in margins):
        raise ValueError("margin values must be floats")

    if callable(hdr_info):
        get_header_id = hdr_info
    elif hasattr(hdr_info, "get_header_id") and callable(hdr_info.get_header_id):
        get_header_id = hdr_info.get_header_id
    elif hdr_info is False:
        get_header_id = lambda s, page=None: ""
    else:
        hdr_info = IdentifyHeaders(doc)
        get_header_id = hdr_info.get_header_id

    def max_header_id(spans, page):
        hdr_ids = sorted(
            [l for l in set([len(get_header_id(s, page=page)) for s in spans]) if l > 0]
        )
        if not hdr_ids:
            return ""
        return "#" * (hdr_ids[0] - 1) + " "

    def resolve_links(links, span, page):
        bbox = pymupdf.Rect(span["bbox"])
        span_text = span["text"].strip()

        overlapping_links = []
        for link in links:
            hot = link["from"]
            if bbox.intersects(hot):
                overlapping_links.append(link)

        if not overlapping_links:
            return None

        if len(overlapping_links) == 1:
            link = overlapping_links[0]
            uri = link["uri"]
            hot = link["from"]

            link_text = page.get_text("text", clip=hot).strip()
            if not link_text:
                link_text = span_text

            if link_text in span_text and link_text != span_text:
                markdown_link = f"[{link_text}]({uri})"
                return span_text.replace(link_text, markdown_link, 1)

            if link_text.startswith("http"):
                return f"[{uri}]({uri})"

            return f"[{link_text}]({uri})"

        result = span_text
        for link in overlapping_links:
            uri = link["uri"]
            hot = link["from"]
            link_text = page.get_text("text", clip=hot).strip()

            if link_text and link_text in result:
                markdown_link = f"[{link_text}]({uri})"
                result = result.replace(link_text, markdown_link, 1)

        return result

    def get_orphan_links(links, page):
        orphan_links = {}

        text_dict = page.get_text("dict")
        all_spans = []
        for block in text_dict.get("blocks", []):
            if block.get("type") == 0:
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        text = span.get("text", "").strip()
                        if text:
                            all_spans.append(
                                {"text": text, "bbox": pymupdf.Rect(span["bbox"])}
                            )

        for link in links:
            hot = link["from"]
            uri = link.get("uri", "")
            if not uri:
                continue

            has_text_overlap = False
            for span in all_spans:
                if span["bbox"].intersects(hot):
                    has_text_overlap = True
                    break

            if not has_text_overlap:
                link_left = hot.x0
                link_y_center = (hot.y0 + hot.y1) / 2

                best_match = None
                best_distance = float("inf")

                for span in all_spans:
                    span_right = span["bbox"].x1
                    span_y_center = (span["bbox"].y0 + span["bbox"].y1) / 2

                    if (
                        span_right < link_left
                        and abs(span_y_center - link_y_center) < 15
                    ):
                        distance = link_left - span_right
                        if distance < best_distance:
                            best_distance = distance
                            best_match = span["text"]

                if best_match and best_distance < 100:
                    orphan_links[best_match] = uri

        return orphan_links

    def save_image(parms, rect, i):
        page = parms.page
        if (
            rect.width < page.rect.width * image_size_limit
            or rect.height < page.rect.height * image_size_limit
        ):
            return ""
        if write_images is True or embed_images is True:
            pix = page.get_pixmap(clip=rect, dpi=DPI)
        else:
            return ""
        if pix.height <= 0 or pix.width <= 0:
            return ""

        if write_images is True:
            filename = os.path.basename(parms.filename).replace(" ", "-")
            image_filename = os.path.join(
                IMG_PATH, f"{filename}-{page.number}-{i}.{IMG_EXTENSION}"
            )
            pix.save(image_filename)
            return image_filename.replace("\\", "/")
        elif embed_images is True:
            data = b2a_base64(pix.tobytes(IMG_EXTENSION)).decode()
            data = f"data:image/{IMG_EXTENSION};base64," + data
            return data
        return ""

