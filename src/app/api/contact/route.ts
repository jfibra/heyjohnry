import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { sendContactNotification } from "@/lib/mail";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      email,
      company,
      phone,
      projectType,
      budget,
      timeline,
      message,
      referenceUrl,
    } = body;

    // Validate required fields
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Please provide your name." },
        { status: 400 }
      );
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Please describe your project or inquiry." },
        { status: 400 }
      );
    }

    const leadData = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      company: company?.trim() || null,
      phone: phone?.trim() || null,
      project_type: projectType || "Web Application",
      budget: budget || "Not specified",
      timeline: timeline || "Flexible",
      message: message.trim(),
      reference_url: referenceUrl?.trim() || null,
      status: "new",
      created_at: new Date().toISOString(),
    };

    // 1. Save to Supabase DB
    let dbSuccess = false;
    try {
      const { error: dbError } = await supabase
        .from("inquiries")
        .insert(leadData);

      if (!dbError) {
        dbSuccess = true;
      } else {
        console.warn("Supabase inquiry insert note:", dbError.message);
      }
    } catch (dbErr) {
      console.warn("Supabase inquiry error:", dbErr);
    }

    // 2. Dispatch email notification to Johnry (build@heyjohnry.com)
    let emailSent = false;
    try {
      const mailResult = await sendContactNotification({
        name: leadData.name,
        email: leadData.email,
        phone: leadData.phone || undefined,
        projectType: leadData.project_type,
        budget: leadData.budget,
        message: leadData.message,
      });
      emailSent = !!mailResult;
    } catch (mailErr) {
      console.warn("Email dispatch error:", mailErr);
    }

    return NextResponse.json({
      success: true,
      dbSaved: dbSuccess,
      emailSent: emailSent,
      message:
        "Thank you! Your project inquiry has been received. Johnry will be in touch shortly.",
    });
  } catch (error: unknown) {
    console.error("API /api/contact error:", error);
    const msg = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
