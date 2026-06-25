from __future__ import absolute_import
from __future__ import division
from __future__ import print_function

import os
import time
import numpy as np

import tensorflow.compat.v1 as tf
tf.disable_v2_behavior()
tf.get_logger().setLevel('ERROR')  # Suppress noisy TF1 warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'


def load_graph(model_file):
    graph = tf.Graph()
    graph_def = tf.compat.v1.GraphDef()
    with open(model_file, "rb") as f:
        graph_def.ParseFromString(f.read())
    with graph.as_default():
        tf.import_graph_def(graph_def)
    return graph


def read_tensor_from_image_file(file_name, input_height=299, input_width=299,
                                input_mean=128, input_std=128):
    """
    Reads and preprocesses an image file into a tensor.
    BUG FIX: Removed argparse (causes conflict in Flask context).
    BUG FIX: tf.Session() → tf.compat.v1.Session()
    BUG FIX: Handles .lower() on extension checks for uppercase filenames.
    """
    file_reader = tf.io.read_file(file_name, "file_reader")

    ext = file_name.lower()
    if ext.endswith(".png"):
        image_reader = tf.image.decode_png(file_reader, channels=3, name='png_reader')
    elif ext.endswith(".gif"):
        image_reader = tf.squeeze(tf.image.decode_gif(file_reader, name='gif_reader'))
    elif ext.endswith(".bmp"):
        image_reader = tf.image.decode_bmp(file_reader, name='bmp_reader')
    else:
        # Default: JPEG (covers .jpg, .jpeg and unknown types)
        image_reader = tf.image.decode_jpeg(file_reader, channels=3, name='jpeg_reader')

    float_caster = tf.cast(image_reader, tf.float32)
    dims_expander = tf.expand_dims(float_caster, 0)
    resized = tf.image.resize(dims_expander, [input_height, input_width])
    normalized = tf.divide(tf.subtract(resized, [input_mean]), [input_std])

    with tf.compat.v1.Session() as sess:
        result = sess.run(normalized)

    return result


def load_labels(label_file):
    """
    BUG FIX: tf.gfile.GFile → tf.io.gfile.GFile (deprecated API)
    """
    labels = []
    with tf.io.gfile.GFile(label_file) as f:
        for line in f.readlines():
            stripped = line.rstrip()
            if stripped:
                labels.append(stripped)
    return labels


def main(img):
    """
    Run footprint classification on the given image path.
    Returns the top predicted label string.

    BUG FIX: Removed argparse.parse_args() which crashed when called from Flask
    because Flask itself has CLI args that argparse would try to parse.
    """
    model_file   = "retrained_graph.pb"
    label_file   = "retrained_labels.txt"
    input_height = 299
    input_width  = 299
    input_mean   = 128
    input_std    = 128
    input_layer  = "Mul"
    output_layer = "final_result"

    if not os.path.exists(model_file):
        raise FileNotFoundError(
            f"Model file '{model_file}' not found. "
            "Ensure retrained_graph.pb is in the project root."
        )
    if not os.path.exists(label_file):
        raise FileNotFoundError(
            f"Labels file '{label_file}' not found. "
            "Ensure retrained_labels.txt is in the project root."
        )

    graph = load_graph(model_file)
    t = read_tensor_from_image_file(
        img,
        input_height=input_height,
        input_width=input_width,
        input_mean=input_mean,
        input_std=input_std,
    )

    input_name  = "import/" + input_layer
    output_name = "import/" + output_layer
    input_operation  = graph.get_operation_by_name(input_name)
    output_operation = graph.get_operation_by_name(output_name)

    with tf.compat.v1.Session(graph=graph) as sess:
        results = sess.run(
            output_operation.outputs[0],
            {input_operation.outputs[0]: t}
        )

    results = np.squeeze(results)
    top_k   = results.argsort()[-5:][::-1]
    labels  = load_labels(label_file)

    return labels[top_k[0]]
