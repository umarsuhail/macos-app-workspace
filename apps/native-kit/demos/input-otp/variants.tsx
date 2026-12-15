import { InputOTP } from "../../kit/input-otp";

export default function InputOTPVariants() {
  return (
    <div className="grid justify-items-center gap-6">
      <InputOTP length={6} groupSize={3} />
      <InputOTP length={4} variant="gradient" defaultValue="42" />
      <InputOTP length={6} variant="underline" />
    </div>
  );
}
