
from pathlib import Path
import sys

from PIL import Image, ImageOps

from app.services.granite import (
    generate_doclang,
    convert_doclang_to_text
)


def test_granite(invoice_path):

    invoice_path = Path(invoice_path)

    if not invoice_path.exists():
        raise FileNotFoundError(
            f"Invoice not found: {invoice_path}"
        )

    print("\n1. Loading invoice image...")

    with Image.open(invoice_path) as source:
        image = ImageOps.exif_transpose(
            source
        ).convert("RGB")

    print("2. Sending image to Granite...")

    raw_doclang = generate_doclang(image)

    print("\n3. Saving raw DocLang...")

    output_dir = Path("granite_test_output")
    output_dir.mkdir(exist_ok=True)

    (output_dir / "raw_doclang.txt").write_text(
        raw_doclang,
        encoding="utf-8"
    )

    print("4. Converting DocLang to readable text...")

    document_text = convert_doclang_to_text(
        raw_doclang
    )

    (output_dir / "converted_text.txt").write_text(
        document_text,
        encoding="utf-8"
    )

    print("\n========== GRANITE TEST RESULTS ==========")

    print("\nRAW DOCLANG:")
    print(raw_doclang)

    print("\nCONVERTED TEXT:")
    print(document_text)

    print("\n==========================================")

    print("\nGranite testing completed!")

    print(f"Output files saved in: {output_dir.resolve()}")


if __name__ == "__main__":

    if len(sys.argv) < 2:
        print(
            "Usage: python test_granite.py <invoice_image_path>"
        )
        sys.exit(1)

    test_granite(sys.argv[1])
