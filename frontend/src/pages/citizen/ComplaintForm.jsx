
import { useEffect, useState } from "react";
import api from "../../services/api";
import "./ComplaintForm.css";

const CATEGORIES = [
  "Garbage Collection",
  "Drainage and Sewage",
  "Road Damage",
  "Streetlight",
  "Water Supply",
  "Public Sanitation",
  "Footpath and Encroachment",
  "Other",
];

const MAX_IMAGES = 5;
const MIN_IMAGES = 2;

function extractData(response) {
  let data = response?.data;

  if (data?.data !== undefined) {
    data = data.data;
  }

  return data;
}

function ComplaintForm({ user, onSuccess, onCancel }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    locality: "",
    address: user?.address || "",
    priority: "Medium",
  });

  const [localities, setLocalities] = useState([]);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);

  const [loadingLocalities, setLoadingLocalities] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [step, setStep] = useState(1);

  useEffect(() => {
    let active = true;

    const loadLocalities = async () => {
      try {
        const response = await api.get("/localities?status=active&limit=100");
        const data = extractData(response);

        const list = Array.isArray(data)
          ? data
          : data?.localities || data?.items || [];

        if (!active) return;

        setLocalities(Array.isArray(list) ? list : []);

        const profileLocality = user?.locality;
        const profileLocalityId =
          typeof profileLocality === "object"
            ? profileLocality?._id
            : profileLocality;

        if (profileLocalityId) {
          const match = list.find(
            (item) => item._id === profileLocalityId
          );

          if (match) {
            setForm((previous) => ({
              ...previous,
              locality: match._id,
            }));
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err?.response?.data?.message ||
              "Unable to load localities. Please try again."
          );
        }
      } finally {
        if (active) setLoadingLocalities(false);
      }
    };

    loadLocalities();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const urls = images.map((file) => URL.createObjectURL(file));

    setPreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [images]);

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleImageSelection = (event) => {
    setError("");
    setSuccess("");

    const selectedFiles = Array.from(event.target.files || []);

    if (!selectedFiles.length) return;

    const validTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    const invalidFile = selectedFiles.find(
      (file) =>
        !validTypes.includes(file.type) ||
        file.size > 5 * 1024 * 1024
    );

    if (invalidFile) {
      setError(
        "Only JPG, PNG and WEBP images up to 5 MB each are allowed."
      );
      event.target.value = "";
      return;
    }

    setImages((previous) => {
      const combined = [...previous, ...selectedFiles];

      if (combined.length > MAX_IMAGES) {
        setError("You can upload a maximum of five images.");
        return combined.slice(0, MAX_IMAGES);
      }

      return combined;
    });

    event.target.value = "";
  };

  const removeImage = (index) => {
    setImages((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index)
    );
  };

  const validateStepOne = () => {
    if (!form.title.trim()) {
      setError("Please enter a complaint title.");
      return false;
    }

    if (!form.description.trim()) {
      setError("Please describe the civic issue.");
      return false;
    }

    if (!form.category.trim()) {
      setError("Please select an issue category.");
      return false;
    }

    return true;
  };

  const validateStepTwo = () => {
    if (!form.locality) {
      setError("Please select your locality.");
      return false;
    }

    if (!form.address.trim()) {
      setError("Please enter the issue address.");
      return false;
    }

    return true;
  };

  const validateStepThree = () => {
    if (images.length < MIN_IMAGES) {
      setError("Please upload at least two images.");
      return false;
    }

    return true;
  };

  const goToNextStep = () => {
    setError("");

    if (step === 1 && !validateStepOne()) return;
    if (step === 2 && !validateStepTwo()) return;
    if (step === 3 && !validateStepThree()) return;

    setStep((previous) => Math.min(previous + 1, 4));
  };

  const submitComplaint = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!validateStepOne() || !validateStepTwo() || !validateStepThree()) {
      setStep(
        !form.title.trim() ||
          !form.description.trim() ||
          !form.category.trim()
          ? 1
          : !form.locality || !form.address.trim()
            ? 2
            : 3
      );
      return;
    }

    if (!localStorage.getItem("nammaCivicToken")) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    setSubmitting(true);

    try {
      // Step 1: Upload images to Cloudinary through the backend.
      const imageData = new FormData();

      images.forEach((image) => {
        imageData.append("images", image);
      });

      const uploadResponse = await api.post(
        "/uploads/images",
        imageData
      );

      const uploadResult = extractData(uploadResponse);
      const uploadedImages = uploadResult?.images;

      if (
        !Array.isArray(uploadedImages) ||
        uploadedImages.length < MIN_IMAGES ||
        uploadedImages.some((image) => !image?.url)
      ) {
        throw new Error(
          "Image upload did not return the required image URLs."
        );
      }

      // Step 2: Submit the complaint using the uploaded image URLs.
      const complaintPayload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        locality: form.locality,
        address: form.address.trim(),
        priority: form.priority,
        images: uploadedImages.map((image) => ({
          url: image.url,
          publicId: image.publicId,
        })),
      };

      const complaintResponse = await api.post(
        "/complaints",
        complaintPayload
      );

      const complaintResult = extractData(complaintResponse);
      const complaint =
        complaintResult?.complaint || complaintResult;

      setSuccess(
        `Complaint submitted successfully${
          complaint?.complaintId
            ? `: ${complaint.complaintId}`
            : "."
        }`
      );

      setForm({
        title: "",
        description: "",
        category: "",
        locality: "",
        address: user?.address || "",
        priority: "Medium",
      });

      setImages([]);
      setStep(1);

      if (onSuccess) {
        onSuccess(complaint);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to submit your complaint. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="complaint-form-container">
      <div className="complaint-form-heading">
        <div>
          <span className="complaint-form-eyebrow">
            CITIZEN SERVICES
          </span>
          <h2>Report a Civic Issue</h2>
          <p>
            Provide accurate information so the responsible
            department can address the issue.
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            className="complaint-cancel-button"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
        )}
      </div>

      <div className="complaint-step-indicator">
        {[
          "Issue Details",
          "Location",
          "Images",
          "Review",
        ].map((label, index) => (
          <div
            key={label}
            className={
              step === index + 1
                ? "complaint-step active"
                : step > index + 1
                  ? "complaint-step completed"
                  : "complaint-step"
            }
          >
            <span>{index + 1}</span>
            <small>{label}</small>
          </div>
        ))}
      </div>

      {error && (
        <div className="complaint-form-alert error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="complaint-form-alert success" role="status">
          {success}
        </div>
      )}

      <form onSubmit={submitComplaint}>
        {step === 1 && (
          <div className="complaint-form-section">
            <h3>Issue Details</h3>

            <label htmlFor="complaint-title">
              Complaint Title *
            </label>
            <input
              id="complaint-title"
              name="title"
              value={form.title}
              onChange={updateField}
              maxLength={120}
              placeholder="Example: Garbage not collected"
              required
            />

            <label htmlFor="complaint-description">
              Description *
            </label>
            <textarea
              id="complaint-description"
              name="description"
              value={form.description}
              onChange={updateField}
              rows={5}
              maxLength={2000}
              placeholder="Describe the issue and how it affects your locality."
              required
            />

            <label htmlFor="complaint-category">
              Issue Category *
            </label>
            <select
              id="complaint-category"
              name="category"
              value={form.category}
              onChange={updateField}
              required
            >
              <option value="">Select issue category</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <label htmlFor="complaint-priority">
              Priority
            </label>
            <select
              id="complaint-priority"
              name="priority"
              value={form.priority}
              onChange={updateField}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        )}

        {step === 2 && (
          <div className="complaint-form-section">
            <h3>Location Details</h3>

            <label htmlFor="complaint-locality">
              Locality *
            </label>

            <select
              id="complaint-locality"
              name="locality"
              value={form.locality}
              onChange={updateField}
              disabled={loadingLocalities}
              required
            >
              <option value="">
                {loadingLocalities
                  ? "Loading localities..."
                  : "Select your locality"}
              </option>

              {localities.map((locality) => (
                <option
                  key={locality._id}
                  value={locality._id}
                >
                  {locality.name ||
                    locality.localityName ||
                    "Unnamed locality"}
                </option>
              ))}
            </select>

            {!loadingLocalities && localities.length === 0 && (
              <p className="complaint-field-help">
                No localities are currently available. Please
                contact the administrator.
              </p>
            )}

            <label htmlFor="complaint-address">
              Exact Issue Address *
            </label>
            <textarea
              id="complaint-address"
              name="address"
              value={form.address}
              onChange={updateField}
              rows={4}
              maxLength={500}
              placeholder="Enter the street, landmark and exact issue location."
              required
            />

            <p className="complaint-field-help">
              Enter the location where the civic issue exists,
              not just your residential address.
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="complaint-form-section">
            <h3>Upload Issue Photographs</h3>
            <p className="complaint-field-help">
              Upload at least two clear photographs. You can
              upload up to five images. JPG, PNG and WEBP
              formats are accepted, with a maximum size of
              5 MB per image.
            </p>

            <label
              htmlFor="complaint-images"
              className="complaint-upload-area"
            >
              <span className="complaint-upload-icon">＋</span>
              <strong>Select photographs</strong>
              <span>Choose images from your device</span>
            </label>

            <input
              id="complaint-images"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImageSelection}
              disabled={images.length >= MAX_IMAGES}
              className="complaint-file-input"
            />

            <p className="complaint-image-count">
              {images.length} of {MAX_IMAGES} images selected
              (minimum {MIN_IMAGES})
            </p>

            {previews.length > 0 && (
              <div className="complaint-image-preview-grid">
                {previews.map((preview, index) => (
                  <div
                    className="complaint-image-preview"
                    key={`${preview}-${index}`}
                  >
                    <img
                      src={preview}
                      alt={`Selected complaint image ${index + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      aria-label={`Remove image ${index + 1}`}
                      disabled={submitting}
                    >
                      ×
                    </button>
                    <small>{images[index]?.name}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="complaint-form-section">
            <h3>Review Your Complaint</h3>

            <div className="complaint-review-item">
              <span>Title</span>
              <strong>{form.title}</strong>
            </div>

            <div className="complaint-review-item">
              <span>Description</span>
              <p>{form.description}</p>
            </div>

            <div className="complaint-review-item">
              <span>Category</span>
              <strong>{form.category}</strong>
            </div>

            <div className="complaint-review-item">
              <span>Priority</span>
              <strong>{form.priority}</strong>
            </div>

            <div className="complaint-review-item">
              <span>Locality</span>
              <strong>
                {localities.find(
                  (item) => item._id === form.locality
                )?.name || "Selected locality"}
              </strong>
            </div>

            <div className="complaint-review-item">
              <span>Issue Address</span>
              <strong>{form.address}</strong>
            </div>

            <div className="complaint-review-item">
              <span>Photographs</span>
              <strong>{images.length} image(s) selected</strong>
            </div>

            <div className="complaint-review-notice">
              Please verify the details before submitting.
              Your complaint will be sent for administrative
              review.
            </div>
          </div>
        )}

        <div className="complaint-form-actions">
          {step > 1 && (
            <button
              type="button"
              className="complaint-back-button"
              onClick={() => {
                setError("");
                setStep((previous) => previous - 1);
              }}
              disabled={submitting}
            >
              Back
            </button>
          )}

          {step < 4 ? (
            <button
              key="next"
              type="button"
              className="complaint-next-button"
              onClick={goToNextStep}
              disabled={
                (step === 2 && loadingLocalities) ||
                submitting
              }
            >
              Continue
            </button>
          ) : (
            <button
              key="submit"
              type="submit"
              className="complaint-next-button"
              disabled={submitting}
            >
              {submitting
                ? "Uploading and submitting..."
                : "Submit Complaint"}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

export default ComplaintForm;
