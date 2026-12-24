import sys
import json
import traceback
from pathlib import Path

from PIL import Image, ImageOps

from app.services import granite


def show_stage(number, title):
    print("\n" + "=" * 65)
    print(f"STEP {number}: {title}")
    print("=" * 65)


def show_error(stage):
    print(f"\nFAILED AT: {stage}")
    traceback.print_exc()


def main():

    # ---------------------------------------------------------
    # STEP 0: CHECK IMAGE PATH
    # ---------------------------------------------------------

    show_stage(0, "IMAGE PATH CHECK")

    if len(sys.argv) < 2:
        print("Usage:")
        print('python debug_granite.py "path/to/invoice.jpg"')
        return

    image_path = Path(sys.argv[1])

    print("Image path:", image_path.resolve())
    print("File exists:", image_path.exists())

    if not image_path.exists():
        print("ERROR: Image file does not exist.")
        return

    print("File size:", image_path.stat().st_size, "bytes")

    # ---------------------------------------------------------
    # STEP 1: CHECK IMAGE READING
    # ---------------------------------------------------------

    show_stage(1, "IMAGE LOADING")

    try:
        with Image.open(image_path) as source:
            print("Image format:", source.format)
            print("Image dimensions:", source.size)
            print("Image mode:", source.mode)

            image = ImageOps.exif_transpose(source).convert("RGB")

        print("Image loaded successfully!")
        print("Final dimensions:", image.size)

    except Exception:
        show_error("IMAGE LOADING")
        return

    # ---------------------------------------------------------
    # STEP 2: CHECK MODEL LOADING
    # ---------------------------------------------------------

    show_stage(2, "GRANITE MODEL LOADING")

    try:
        granite.load_model()

        print("Processor loaded:", granite.processor is not None)
        print("Model loaded:", granite.model is not None)

        if granite.model is not None:
            print("Model device:", granite.model.device)

        print("MODEL LOADING SUCCESSFUL!")

    except Exception:
        show_error("MODEL LOADING")
        return

    # ---------------------------------------------------------
    # STEP 3: CHECK IMAGE TO DOCLANG
    # ---------------------------------------------------------

    show_stage(3, "GRANITE IMAGE READING")

    try:
        raw_doclang = granite.generate_doclang(image)

        print("\nRaw DocLang output:")
        print(repr(raw_doclang))

        print("\nOutput length:", len(raw_doclang))

        if not raw_doclang.strip():
            print("ERROR: Granite returned empty DocLang.")
            return

        output_file = Path("debug_raw_doclang.txt")

        output_file.write_text(
            raw_doclang,
            encoding="utf-8"
        )

        print("\nDocLang saved to:", output_file.resolve())
        print("IMAGE READING SUCCESSFUL!")

    except Exception:
        show_error("GRANITE IMAGE READING")
        return

    # ---------------------------------------------------------
    # STEP 4: CHECK DOCLANG TO JSON
    # ---------------------------------------------------------

    show_stage(4, "STRUCTURED JSON EXTRACTION")

    try:
        invoice_data = granite.convert_to_json(raw_doclang)

        print("\nExtracted invoice JSON:")

        print(
            json.dumps(
                invoice_data,
                indent=4,
                ensure_ascii=False
            )
        )

        output_file = Path("debug_invoice_json.json")

        output_file.write_text(
            json.dumps(
                invoice_data,
                indent=4,
                ensure_ascii=False
            ),
            encoding="utf-8"
        )

        print("\nJSON saved to:", output_file.resolve())
        print("JSON EXTRACTION SUCCESSFUL!")

    except Exception:
        show_error("STRUCTURED JSON EXTRACTION")
        return

    # ---------------------------------------------------------
    # STEP 5: CHECK PYTHON VERIFICATION
    # ---------------------------------------------------------

    show_stage(5, "INVOICE VERIFICATION")

    try:
        verification = granite.classify_invoice(invoice_data)

        print("\nVerification result:")

        print(
            json.dumps(
                verification,
                indent=4,
                ensure_ascii=False
            )
        )

        print("\nVERIFICATION SUCCESSFUL!")

    except Exception:
        show_error("INVOICE VERIFICATION")
        return

    # ---------------------------------------------------------
    # FINAL RESULT
    # ---------------------------------------------------------

    show_stage("FINAL", "ALL TESTS COMPLETED")

    print("Image loading: SUCCESS")
    print("Model loading: SUCCESS")
    print("Image reading: SUCCESS")
    print("JSON extraction: SUCCESS")
    print("Invoice verification: SUCCESS")

    print("\nYour standalone Granite pipeline completed.")


if __name__ == "__main__":
    main()