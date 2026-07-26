import matplotlib.pyplot as plt

epochs = list(range(1, 11))

train_loss = [
    1.0486,
    0.6331,
    0.5206,
    0.4548,
    0.3978,
    0.3606,
    0.3287,
    0.3032,
    0.2972,
    0.2830
]

val_top1 = [
    0.5415,
    0.6015,
    0.6224,
    0.6500,
    0.6604,
    0.6722,
    0.6797,
    0.6803,
    0.6886,
    0.6883
]

val_top5 = [
    0.9326,
    0.9576,
    0.9684,
    0.9764,
    0.9818,
    0.9854,
    0.9859,
    0.9869,
    0.9879,
    0.9885
]

# Loss curve
plt.figure(figsize=(8,5))
plt.plot(epochs, train_loss, marker='o', linewidth=2)
plt.title('Training Loss')
plt.xlabel('Epoch')
plt.ylabel('Loss')
plt.grid(True)
plt.tight_layout()
plt.savefig('training_loss.png', dpi=300)
plt.show()

# Accuracy curves
plt.figure(figsize=(8,5))
plt.plot(epochs, val_top1, marker='o', linewidth=2, label='Top-1 Accuracy')
plt.plot(epochs, val_top5, marker='s', linewidth=2, label='Top-5 Accuracy')
plt.title('Validation Accuracy')
plt.xlabel('Epoch')
plt.ylabel('Accuracy')
plt.legend()
plt.grid(True)
plt.tight_layout()
plt.savefig('validation_accuracy.png', dpi=300)
plt.show()

# Combined figure
plt.figure(figsize=(10,5))

plt.subplot(1,2,1)
plt.plot(epochs, train_loss, marker='o')
plt.title('Training Loss')
plt.xlabel('Epoch')
plt.ylabel('Loss')
plt.grid(True)

plt.subplot(1,2,2)
plt.plot(epochs, val_top1, marker='o', label='Top-1')
plt.plot(epochs, val_top5, marker='s', label='Top-5')
plt.title('Validation Accuracy')
plt.xlabel('Epoch')
plt.ylabel('Accuracy')
plt.legend()
plt.grid(True)

plt.tight_layout()
plt.savefig('training_curves.png', dpi=300)
plt.show()