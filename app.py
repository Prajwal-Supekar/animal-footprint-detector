from flask import Flask, request, render_template, jsonify
import os
from werkzeug.utils import secure_filename

# Lazy-load label_image so app starts even if model files are missing
label_image = None

def get_label_image():
    global label_image
    if label_image is None:
        import label_image as li
        label_image = li
    return label_image

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}

ANIMAL_INFO = {
    "Bear":     {"message": "Dangerous wild animal! Keep a safe distance.", "risk": "high",   "icon": "🐻"},
    "Cat":      {"message": "Small feline detected — no risk to humans.",    "risk": "low",    "icon": "🐱"},
    "Horse":    {"message": "Wild horse detected — approach with caution.",  "risk": "medium", "icon": "🐴"},
    "Rat":      {"message": "Small rodent detected — no significant risk.",  "risk": "low",    "icon": "🐀"},
    "Squirrel": {"message": "Woodland squirrel — harmless to humans.",       "risk": "low",    "icon": "🐿️"},
    "Rabbit":   {"message": "Rabbit detected — completely harmless.",        "risk": "low",    "icon": "🐰"},
    "Duck":     {"message": "Waterfowl detected — no risk.",                 "risk": "low",    "icon": "🦆"},
    "Chicken":  {"message": "Poultry detected — no risk.",                   "risk": "low",    "icon": "🐔"},
    "Cow":      {"message": "Wild bovine detected — maintain safe distance.","risk": "medium", "icon": "🐄"},
    "Dog":      {"message": "Hunting dog detected — approach with caution.", "risk": "medium", "icon": "🐕"},
}

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max upload


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/')
@app.route('/first')
def first():
    return render_template('first.html')


@app.route('/login')
def login():
    return render_template('login.html')


@app.route('/chart')
def chart():
    return render_template('chart.html')


@app.route('/index')
def index():
    return render_template('index.html')


@app.route('/predict', methods=['POST'])
def upload():
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400

    f = request.files['file']

    if not f or f.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    if not allowed_file(f.filename):
        return jsonify({'error': 'Invalid file type. Use PNG, JPG, GIF, or BMP.'}), 400

    file_path = secure_filename(f.filename)
    f.save(file_path)

    try:
        li = get_label_image()
        result = li.main(file_path)
        result = result.strip().title()

        if result in ANIMAL_INFO:
            info = ANIMAL_INFO[result]
            return jsonify({
                'animal': result,
                'message': info['message'],
                'risk': info['risk'],
                'icon': info['icon']
            })
        else:
            return jsonify({
                'animal': result,
                'message': 'Animal identified successfully.',
                'risk': 'unknown',
                'icon': '🦎'
            })

    except Exception as e:
        app.logger.error(f"Prediction error: {e}")
        return jsonify({'error': f'Detection failed: {str(e)}'}), 500

    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


if __name__ == '__main__':
    app.run(debug=False)
