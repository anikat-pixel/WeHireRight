import React, { useState } from "react";
import { supabase } from "../../lib/supabase";
import { Button } from "./Button";
import { Input } from "./Input";
import { Modal } from "./Modal";
interface AddRecruiterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRecruiterAdded: () => void;
}

const AddRecruiterModal: React.FC<AddRecruiterModalProps> = ({
  isOpen,
  onClose,
  onRecruiterAdded,
}) => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddRecruiter = async () => {
    setLoading(true);
    setError(null);

    try {
      // Sign up recruiter in Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) {
        throw authError;
      }

      const userId = authData.user?.id;
      if (!userId) {
        throw new Error("User ID not returned from Supabase.");
      }

      // Insert recruiter profile into profiles table
      const { error: profileError } = await supabase.from("profiles").insert([
        {
          id: userId,
          full_name: fullName,
          email,
          phone,
          role,
        },
      ]);

      if (profileError) {
        throw profileError;
      }

      onRecruiterAdded();
      onClose();

      // Reset form
      setFullName("");
      setEmail("");
      setPhone("");
      setRole("");
      setPassword("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
  open={isOpen}
  onClose={onClose}
  title="..."
>
      <div className="modal-body">
        <label>
          Full Name
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter full name"
          />
        </label>
        <label>
          Email
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email"
          />
        </label>
        <label>
          Phone
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Enter phone number"
          />
        </label>
        <label>
          Role
          <Input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Enter role"
          />
        </label>
        <label>
          Password
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
          />
        </label>
        {error && <p className="error-text">{error}</p>}
      </div>
      <div className="modal-footer">
        <Button onClick={onClose} variant="secondary">
          Cancel
        </Button>
        <Button onClick={handleAddRecruiter} disabled={loading}>
          {loading ? "Adding..." : "Add Recruiter"}
        </Button>
      </div>
    </Modal>
  );
};

export default AddRecruiterModal;
