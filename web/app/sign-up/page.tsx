'use client';

import { SignUp } from '@clerk/nextjs';
import Logo from '@/components/Logo';

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-white">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <Logo width={240} height={72} variant="full" />
          </div>
        </div>
        <SignUp 
          routing="path"
          path="/sign-up"
          signInUrl="/login"
          afterSignUpUrl="/"
          appearance={{
            elements: {
              rootBox: "mx-auto",
              card: "shadow-lg border-2 border-gray-100",
            },
          }}
        />
      </div>
    </div>
  );
}

