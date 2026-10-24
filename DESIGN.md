---
name: Trion Next
description: ฝากกดบัตร ฝากขาย เช่ากล้อง — บริการ one-stop สำหรับคนไปคอนเสิร์ต
colors:
  signal-blue: "#2563eb"
  signal-blue-soft: "#dbeafe"
  signal-blue-night: "#60a5fa"
  stage-red: "#ef4444"
  stage-red-soft: "#fee2e2"
  stage-red-night: "#f87171"
  backstage-navy: "#0f172a"
  backstage-navy-muted: "#b6c6ea"
  paper: "#ffffff"
  paper-shade: "#f1f5f9"
  hairline: "#e2e8f0"
  quiet-ink: "#5c6670"
  confirmed-green: "#1f7a4a"
  confirmed-green-soft: "#dff1e6"
  caution-amber: "#a85d00"
  caution-amber-soft: "#fcebd5"
  refusal-red: "#b4232f"
  refusal-red-soft: "#fbe3e5"
typography:
  display:
    fontFamily: "IBM Plex Sans Thai, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "IBM Plex Sans Thai, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "IBM Plex Sans Thai, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "IBM Plex Sans Thai, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "IBM Plex Sans Thai, Noto Sans Thai, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "14px"
  lg: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.signal-blue}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "44px"
  button-ghost:
    textColor: "{colors.signal-blue}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "44px"
  button-marquee:
    backgroundColor: "{colors.stage-red}"
    textColor: "{colors.backstage-navy}"
    rounded: "{rounded.full}"
    padding: "0 20px"
    height: "44px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.backstage-navy}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "20px"
  badge:
    backgroundColor: "{colors.signal-blue-soft}"
    textColor: "{colors.signal-blue}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
---

# Design System: Trion Next

## Overview

**Creative North Star: "The Backstage Concierge"**

Trion Next คือพนักงานหลังเวทีที่ดูแลคุณอย่างเงียบๆ: งาน ศิลปิน และบัตร เป็นพระเอกของทุกหน้า ส่วน UI รอบข้างสงบ มั่นคง และแม่นยำ ความพรีเมียมไม่ได้มาจากเอฟเฟกต์ แต่มาจากความประณีตของระยะห่าง ลำดับตัวอักษร และการบอกสถานะ/เรื่องเงินอย่างตรงไปตรงมา

ระบบตอนนี้เป็นพื้นขาวสะอาดตัดด้วยน้ำเงินสัญญาณและกรมท่าหลังเวที แดงใช้เป็นแสงไฟเวที (marquee) เฉพาะจุดที่ต้องการความสนใจ ความหนาแน่นปานกลาง: ข้อความส่วนใหญ่ขนาด 14px บนจอมือถือ 360px เป็นฐาน รองรับทั้งโหมดสว่างและมืดผ่าน `prefers-color-scheme` และ `[data-theme]`

ทิศทางของคอมโพเนนต์คือ **ประณีต เงียบ มีระดับ** — ของที่มีอยู่ (ปุ่มแคปซูลสีเต็ม, การ์ดโค้งมาก) ใช้ต่อได้ แต่ของใหม่ควรเอนไปทางเบาลง: เส้นบาง สีเต็มเฉพาะการกระทำหลักจริงๆ ของหน้า

**Key Characteristics:**
- พื้นขาว/กรมท่า ตัดน้ำเงินสัญญาณ — แดงปรากฏน้อยและมีความหมาย
- ฟอนต์ไทยตัวเดียว ลำดับชั้นมาจากน้ำหนักและขนาด
- ทรงแคปซูลสำหรับสิ่งที่กดได้ มุมโค้งใหญ่สำหรับพื้นที่
- เงานุ่มอมกรมท่า ใช้เฉพาะของที่ลอยอยู่เหนือหน้า
- รองรับทั้งสองโหมด ทั้งสองต้องดูตั้งใจเท่ากัน

## Colors

พาเลตต์น้ำเงิน-แดง-กรมท่าที่มาจากโลโก้ตัว T บนพื้นขาวสะอาด (กำหนดใน `apps/web/src/app/globals.css` ซึ่ง override ค่ากลางของ `packages/ui/src/styles/tokens.css`)

### Primary
- **Signal Blue**: ปุ่มหลัก ลิงก์ focus ring และสถานะที่กำลังดำเนินการ เป็นสีที่บอกว่า "ตรงนี้กดได้" ในโหมดมืดเปลี่ยนเป็น **Signal Blue Night** ที่สว่างขึ้น พื้นอ่อน (**Signal Blue Soft**) ใช้เป็น hover ของปุ่มรองและ badge

### Secondary
- **Stage Red**: แสงไฟเวที — countdown วันเปิดขาย, ป้ายด่วน, ปุ่ม marquee ที่ใช้ไม่บ่อย ในโหมดมืดเป็น **Stage Red Night**

### Neutral
- **Backstage Navy**: ตัวหนังสือหลัก พื้นของส่วนเข้ม (footer, โชว์รีลหน้าแรก, หน้า login) และพื้นของโหมดมืด ตัวหนังสือบนพื้นนี้ใช้ **Backstage Navy Muted** สำหรับข้อความรอง
- **Paper**: พื้นหน้าและพื้นการ์ดในโหมดสว่าง
- **Paper Shade**: พื้นรอง เช่น badge กลาง แถบ และส่วนที่ต้องแยกโทน
- **Hairline**: เส้นขอบการ์ด ช่องกรอก และเส้นแบ่ง
- **Quiet Ink**: ข้อความรอง/คำอธิบาย (ค่านี้มาจาก tokens กลาง ยังเป็นเทาอมเขียว ไม่ใช่เทาอมกรมท่าเหมือนสีอื่น)

### Status
- **Confirmed Green / Caution Amber / Refusal Red** พร้อมพื้นอ่อนของแต่ละสี: ใช้กับสถานะคำขอ การชำระเงิน และข้อผิดพลาดเท่านั้น ไม่ใช้ตกแต่ง

### Named Rules
**The Marquee Rule.** Stage Red คือแสงไฟเวที ไม่ใช่สีตกแต่ง — ถ้าหน้าจอหนึ่งมีแดงมากกว่า 1–2 จุด แปลว่าใช้เกิน
**The Status Is Not Decoration Rule.** สีเขียว/อำพัน/แดงสถานะ ใช้บอกผลจริงของคำขอหรือเงินเท่านั้น

## Typography

**Display Font:** IBM Plex Sans Thai (fallback Noto Sans Thai, system-ui)
**Body Font:** IBM Plex Sans Thai — ตัวเดียวทั้งระบบ รวมตัวเลข (ตัวเลขที่ต้องตรงหลักใช้ `tabular-nums`)

**Character:** ฟอนต์ไทยที่อ่านง่ายทั้งไทยและอังกฤษ เลือกไว้เพราะรองรับภาษาไทยครบ ลำดับชั้นมาจากน้ำหนัก (semibold/bold) และขนาด ไม่ได้มาจากการคู่ฟอนต์ การเปลี่ยนหรือเพิ่ม display font ต้องคุยกับทีมก่อนและต้องรองรับไทย

### Hierarchy
- **Display** (bold, 30px มือถือ → 36px จอใหญ่, line-height 1.25, tracking แน่นขึ้นเล็กน้อย): หัวข้อหลักของหน้า (h1)
- **Headline** (bold, 24px → 30px): หัวข้อ section เช่น "งานที่กำลังจะเปิดขาย"
- **Title** (semibold, 18px): ชื่อการ์ดและกล่องเนื้อหา
- **Body** (regular, 14px, line-height 1.65): ข้อความทั่วไป — ย่อหน้ายาวจำกัดความกว้าง 60–65ch
- **Label** (semibold, 12px): badge, ป้ายสถานะ, ข้อความกำกับ

### Named Rules
**The Thai-First Rule.** ทุกขนาดต้องทดสอบกับข้อความไทยที่มีสระบน-ล่างและวรรณยุกต์ซ้อน line-height ต่ำกว่า 1.25 ห้ามใช้กับข้อความไทย

## Layout

Mobile-first: ทุกหน้าต้องใช้งานได้บนจอ 360px คอนเทนเนอร์หลักกว้างสุด 1280px (`max-w-7xl`) สำหรับ header และ 1152px (`max-w-6xl`) สำหรับเนื้อหา ส่วนที่กว้างเต็มจอ (เช่น โชว์รีลหน้าแรก) ใช้ `.full-bleed` ซึ่งหักความกว้างแถบเมนูพนักงาน (256px ที่จอ ≥ 1280px) ออก

จังหวะระยะห่างใช้สเกล 4px ของ Tailwind: ภายใน section ห่าง 20px ระหว่างคอลัมน์ footer ห่าง 40px และก่อน footer ห่าง 96px header ติดด้านบน (sticky) และเคารพ safe-area ของมือถือ

## Elevation & Depth

พื้นผิวส่วนใหญ่แบน แยกชั้นด้วยเส้น Hairline และพื้น Paper Shade เงาใช้เฉพาะของที่ **ลอยอยู่เหนือหน้า** เท่านั้น — แถบเมนูหลัก เมนู dropdown และปุ่มเด่นบนพื้นเข้ม เงาทั้งหมดเป็นเงานุ่ม ระยะยาว และอมสีกรมท่า/น้ำเงิน ไม่ใช่เงาดำ

### Shadow Vocabulary
- **Floating nav** (`box-shadow: 0 8px 30px -12px rgba(15,31,79,0.25)`): แถบเมนูทรงแคปซูลใน header (คู่กับพื้นโปร่ง 90% + backdrop-blur)
- **Menu panel** (`box-shadow: 0 20px 50px -20px rgba(15,31,79,0.35)`): เมนู dropdown ที่กางออกจาก header
- **Lifted surface** (`box-shadow: 0 30px 60px -30px rgba(15,23,42,0.35)`): พื้นที่ใหญ่ที่ลอยเหนือพื้นหลัง
- **Primary glow** (`box-shadow: 0 18px 34px -14px rgba(37,99,235,0.75)`): ปุ่มหลักบนพื้นเข้ม/หน้า login
- **Focus halo** (`box-shadow: 0 0 0 4px rgba(37,99,235,0.15)`): วงรอบช่องกรอกที่กำลังใช้งาน

### Named Rules
**The Float-Only Rule.** การ์ดและพื้นที่ปกติไม่มีเงา เงาเป็นสัญญาณว่า "สิ่งนี้ลอยอยู่เหนือหน้า" เท่านั้น

## Shapes

ภาษาทรงมีสองระดับ: **สิ่งที่กดได้เป็นแคปซูล** (ปุ่ม badge chip แถบเมนู — โค้งเต็ม) และ **พื้นที่เป็นสี่เหลี่ยมมุมโค้งใหญ่** (การ์ด 24px, ช่องกรอกและเมนูย่อย 14px, ของเล็ก 6px) ทั้งระบบจงใจโค้งมากเพื่อให้รู้สึกเป็นมิตร ไม่มีมุมฉาก เส้นขอบบาง 1px ทั้งหมด

## Components

### Buttons
นุ่มนวลและกดง่าย ความสูงขั้นต่ำ 44px ทุกขนาดที่ใช้กับนิ้ว
- **Shape:** แคปซูลโค้งเต็ม (9999px)
- **Primary:** พื้น Signal Blue ตัวหนังสือขาว semibold 14px padding ข้าง 20px — ใช้กับการกระทำหลัก **หนึ่งอย่าง** ต่อหน้า
- **Hover / Focus:** hover สีจางลง 10% focus-visible เป็น outline 2px สี Signal Blue ห่าง 2px
- **Secondary:** พื้นขาว เส้นขอบและตัวหนังสือ Signal Blue hover เป็นพื้น Signal Blue Soft
- **Ghost:** ตัวหนังสือ Signal Blue ไม่มีพื้น hover เป็นพื้นอ่อน
- **Marquee:** พื้น Stage Red ตัวหนังสือกรมท่า — สำหรับจุดที่เป็นแสงไฟเวทีจริงๆ เท่านั้น
- **Sizes:** sm (36px, 12px) / md (44px) / lg (48px, 16px)

### Chips / Badges
- **Style:** แคปซูล label 12px semibold พื้นอ่อน + ตัวหนังสือสีเข้มของโทนเดียวกัน (neutral, primary, success, warning, danger, marquee)
- **State:** ป้ายสถานะมีจุดกลม 6px สีเดียวกับตัวหนังสือนำหน้า

### Cards / Containers
- **Corner Style:** มุมโค้งใหญ่ (24px)
- **Background:** Paper
- **Shadow Strategy:** ไม่มีเงา (The Float-Only Rule)
- **Border:** Hairline 1px
- **Internal Padding:** 20px หัวการ์ดใช้ Title

### Inputs / Fields
- **Style:** พื้นขาว เส้น Hairline มุม 14px สูง 44px ข้อความ 14px placeholder สี Quiet Ink
- **Focus:** outline 2px Signal Blue ห่าง 1px
- **Error:** เส้นขอบเปลี่ยนเป็น Refusal Red ผ่าน `aria-invalid`

### Navigation
แถบเมนูหลักเป็นแคปซูลลอยบนพื้นโปร่ง 90% + blur พร้อมเงา Floating nav ข้อความ semibold 14px เมนูย่อยกางเป็นแผงมุม 24px เงา Menu panel รายการ hover เป็นพื้น Signal Blue Soft บนมือถือเมนูเลื่อนแนวนอนได้ และมีเมนูลูกค้าแบบ drawer เลื่อนจากซ้าย พนักงานมีแถบเมนูด้านข้าง 256px ที่จอ ≥ 1280px

### Poster (signature, ชั่วคราว)
โปสเตอร์ตัวอักษรแทนรูปงานจริง (`apps/web/src/components/poster.tsx`): พื้นไล่สี 3 จุดที่คำนวณ hue จากชื่องาน ทับด้วยลายจุด และชื่องานตัวใหญ่สีขาว ใช้ `role="img"` + `aria-label` **สถานะ: ตัวแทนชั่วคราวจนกว่าจะมีรูปงานจริงที่มีสิทธิ์ใช้** — สีที่ได้มักออกม่วง-น้ำเงิน ซึ่งไม่ใช่ทิศทางระยะยาวของแบรนด์ อย่าขยายรูปแบบนี้ไปใช้กับคอมโพเนนต์อื่น

## Do's and Don'ts

### Do:
- **Do** ใช้ปุ่มสีเต็ม (Primary) กับการกระทำหลักหนึ่งอย่างต่อหน้า ที่เหลือใช้ Secondary/Ghost
- **Do** ใช้ Stage Red เฉพาะจุดที่เป็นแสงไฟเวทีจริง (The Marquee Rule)
- **Do** ให้ทุกสิ่งที่กดได้สูงอย่างน้อย 44px และมี focus-visible ที่เห็นชัด
- **Do** ทดสอบทุกหน้าทั้งโหมดสว่างและมืด และบนจอ 360px
- **Do** จำกัดย่อหน้ายาวไว้ที่ 60–65ch

### Don't:
- **Don't** ใส่เงาให้การ์ดหรือพื้นที่ปกติ — เงาสำหรับของที่ลอยเท่านั้น
- **Don't** ใช้ตัวหนังสือไล่สี (gradient text) หรือแถบสีหนาด้านข้างการ์ด
- **Don't** ขยายสไตล์ไล่สีม่วง-น้ำเงินของโปสเตอร์ชั่วคราวไปที่ส่วนอื่น
- **Don't** ใช้สีสถานะ (เขียว/อำพัน/แดง) เป็นสีตกแต่ง
- **Don't** ใช้ line-height ต่ำกว่า 1.25 กับข้อความไทย
