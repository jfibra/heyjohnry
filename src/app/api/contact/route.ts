import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { sendInquiryEmail } from "@/lib/mail";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, projectType, budget, message } = body;

    // Validation
    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Name, email, and message are required fields." },
        { status: 400 }
      );
    }

    // 1. Save to Supabase inquiries table
    let dbSaved = false;
    try {
      const { error } = await supabaseAdmin.from("inquiries").insert([
        {
          name: name.trim(),
          email: email.trim(),
          phone: phone ? phone.trim() : null,
          project_type: projectType || null,
          budget: budget || null,
          message: message.trim(),
        },
      ]);
      if (error) {
        console.warn("Supabase insert notice:", error.message);
      } else {
        dbSaved = true;
      }
    } catch (err: unknown) {
      console.warn("Supabase exception:", err);
    }

    // 2. Dispatch email notification via Hostinger SMTP
    let emailSent = false;
    try {
      await sendInquiryEmail({
        name,
        email,
        phone,
        projectType,
        budget,
        message,
      });
      emailSent = true;
    } catch (emailErr: unknown) {
      console.error("SMTP Error sending email:", emailErr);
    }

    return NextResponse.json({
      success: true,
      dbSaved,
      emailSent,
      message: "Thank you! Your inquiry has been sent successfully. I will get back to you shortly.",
    });
  } catch (err: unknown) {
    console.error("Contact API error:", err);
    return NextResponse.json(
      { error: "Failed to process inquiry. Please try again or email directly at build@heyjohnry.com" },
      { status: 500 }
    );
  }
}
