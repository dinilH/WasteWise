import React, { useState } from 'react';

const ContactForm = () => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    department: 'General Administration',
    caseDescription: '',
  });

  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage(null);

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        setStatusMessage({ type: 'success', text: 'Inquiry submitted successfully!' });
        setFormData({
          fullName: '',
          email: '',
          department: 'General Administration',
          caseDescription: '',
        });
      } else {
        setStatusMessage({ type: 'error', text: data.message || 'Submission failed.' });
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: 'Network error. Please try again later.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="contact-form">
      <h2>Official Inquiry Portal</h2>
      <p>Formal requests are documented and tracked via our internal CRM.</p>

      {statusMessage && (
        <div className={`status-banner ${statusMessage.type}`}>
          {statusMessage.text}
        </div>
      )}

      <div className="form-group">
        <label>FULL NAME</label>
        <input
          type="text"
          name="fullName"
          placeholder="Kamal Perera"
          value={formData.fullName}
          onChange={handleChange}
          required
        />
      </div>

      <div className="form-group">
        <label>EMAIL ADDRESS</label>
        <input
          type="email"
          name="email"
          placeholder="name@email.com"
          value={formData.email}
          onChange={handleChange}
          required
        />
      </div>

      <div className="form-group">
        <label>DEPARTMENT OF INTEREST</label>
        <select
          name="department"
          value={formData.department}
          onChange={handleChange}
        >
          <option value="General Administration">General Administration</option>
          <option value="Urban Infrastructure">Urban Infrastructure</option>
          <option value="Waste Management">Waste Management</option>
          <option value="Emergency Services">Emergency Services</option>
        </select>
      </div>

      <div className="form-group">
        <label>CASE DESCRIPTION</label>
        <textarea
          name="caseDescription"
          placeholder="Describe the situation or request in detail..."
          value={formData.caseDescription}
          onChange={handleChange}
          rows="4"
          required
        />
      </div>

      <button type="submit" disabled={loading}>
        {loading ? 'Dispatching...' : 'Dispatch Message 🚀'}
      </button>
    </form>
  );
};

export default ContactForm;