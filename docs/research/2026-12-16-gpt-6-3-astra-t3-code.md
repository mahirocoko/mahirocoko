# GPT-6.3 Astra ใน T3 Code — Reasoning, Service Tier และ Cyber Access

บันทึกวันที่ 16 ธันวาคม 2026

ไป research จากเอกสาร OpenAI ล่าสุด และเช็กข้อมูลจาก Codex CLI `0.178.0` ในเครื่องโดยตรงแล้วครับ สำหรับ **GPT-6.3 Astra ใน T3 Code** มีรายละเอียดที่น่าสนใจ โดยเฉพาะ Ultra กับ persistent ที่ทำงานต่างจากระดับอื่นพอสมควร

## 1. Reasoning — ระดับการคิดและวิธีทำงาน

| ระดับ | ลักษณะการทำงาน | เหมาะกับงาน |
|---|---|---|
| **Low** | คิดน้อย ตอบเร็ว | แก้ typo, เปลี่ยนชื่อ, แก้ CSS เล็กน้อย |
| **Medium** ⭐ | สมดุลความเร็วกับการคิด | เขียน component, CRUD, แก้บั๊กทั่วไป |
| **High** | วิเคราะห์ปัญหาลึกขึ้น | Implement feature, debugging, refactoring |
| **Extra High** | วิเคราะห์ความสัมพันธ์และเงื่อนไขซับซ้อน | แก้บั๊กข้ามหลายไฟล์, code review, ออกแบบ architecture |
| **Max** | ใช้ความสามารถในการคิดระดับสูงสุด | ปัญหาที่ยากมาก, architectural decision, root cause analysis |
| **Ultra** | คิดระดับสูงสุด พร้อมแบ่งงานให้ subagent อัตโนมัติ | งานใหญ่ที่แบ่งทำพร้อมกันได้หลายส่วน |
| **persistent** | ทำงานต่อเนื่อง ทดลอง ตรวจสอบ และปรับปรุงจนบรรลุเป้าหมาย | Migration ใหญ่, สร้างโปรเจกต์, ไล่แก้ test จนผ่าน |

ชื่อและพฤติกรรมทั้ง 7 ระดับตรงกับข้อมูลที่ตรวจจาก `codex debug models` ในเครื่อง ส่วนตัวอย่างงานเป็นคำแนะนำในการเลือกใช้ของผม

อ้างอิง [OpenAI Models](https://learn.chatgpt.com/docs/models) · [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra)

## 2. Max vs Ultra vs persistent ต่างกันยังไง

สามตัวนี้น่าสนใจที่สุด เพราะเป็นคนละวิธีในการเพิ่มความสามารถ

### Max — คิดให้ลึกที่สุด

เน้นความสามารถในการวิเคราะห์โจทย์ยาก ๆ ของ agent หลัก

ตัวอย่างคำสั่ง

> วิเคราะห์ architecture ของ authentication ทั้งระบบ หา root cause ของปัญหา race condition และเสนอวิธีแก้ที่กระทบระบบเดิมน้อยที่สุด

เหมาะกับงานที่ต้องอาศัยความเข้าใจภาพรวมและการตัดสินใจที่ซับซ้อน

### Ultra — แบ่งกันคิด แบ่งกันทำ

OpenAI ระบุว่า Ultra สามารถใช้ subagent ทำงานหลายส่วนพร้อมกันได้อัตโนมัติ

สมมติสั่งให้ implement ระบบใหม่ อาจแบ่งงานลักษณะนี้

```text
Main Agent
 ├── Agent A  → Backend API
 ├── Agent B  → Frontend UI
 ├── Agent C  → Database
 └── Agent D  → Tests
       ↓
Main Agent ตรวจและรวมผลลัพธ์
```

มีโอกาสเสร็จเร็วกว่า Max สำหรับงานที่แบ่งกันทำได้ แต่ก็อาจใช้ token มากกว่า โดยจำนวน agent และการแบ่งงานขึ้นอยู่กับโจทย์และข้อกำหนดของ client

อ้างอิง [OpenAI Models — Ultra mode](https://learn.chatgpt.com/docs/models)

### persistent — ทำต่อจนบรรลุเป้าหมาย

ตัวนี้เน้นความต่อเนื่องในการทำงาน สามารถกลับมาทบทวนสมมติฐานและปรับวิธีแก้จากผลที่ได้ในแต่ละรอบ

```text
รับเป้าหมาย
    ↓
ลงมือทำ
    ↓
ตรวจสอบผล
    ↓
พบปัญหา → วิเคราะห์ใหม่ → แก้ไข → ตรวจซ้ำ
    ↓
บรรลุเป้าหมาย
```

เช่น

> Migrate โปรเจกต์ทั้งหมดให้เสร็จ แก้ breaking changes รัน typecheck, lint และ test จนผ่านทั้งหมด

OpenAI ระบุว่า Persistent reasoning ใน Responses API สามารถทำงานได้นานสูงสุด **24 ชั่วโมง** แต่ยังไม่มีข้อมูลยืนยันว่า T3 Code ใช้เพดานเวลาเดียวกัน และโหมดนี้อาจใช้ token จำนวนมาก

อ้างอิง [Persistent reasoning](https://developers.openai.com/api/docs/guides/persistent-reasoning) · [Long-running work](https://learn.chatgpt.com/docs/long-running-work)

## 3. Service Tier — Standard vs Fast

เป็นการเลือกความเร็วในการประมวลผล แยกจากระดับ Reasoning

| | Standard | Fast |
|---|---:|---:|
| ความเร็วตามที่ UI ระบุ | 1x | 2x |
| อัตราการใช้โควตา | 1x | 2x |
| อัตราการใช้เครดิต | 1x | 2x |
| เลือกระดับ Reasoning | ได้ | ได้ |

สำหรับ GPT-6.3 Astra ทาง OpenAI ระบุอัตราการใช้ Fast ที่ **2 เท่า** ทั้งโควตาในแพ็กเกจและเครดิต

ดังนั้นสามารถเลือกได้ทั้ง

- **Low + Fast** — เน้นตอบเร็วมาก
- **High + Fast** — งานซับซ้อนที่ต้องการความเร็ว
- **Max + Fast** — คิดเต็มที่และประมวลผลเร็วขึ้น
- **Ultra + Fast** — แบ่งงานพร้อมประมวลผลเร็วขึ้น มีโอกาสกินโควตาสูงมาก

ทั้งนี้ ความเร็ว 2x ไม่ได้รับประกันว่าเวลาจบงานจะลดลงครึ่งหนึ่ง เพราะยังมีเวลารอ build, test และเครื่องมืออื่น ๆ

อ้างอิง [OpenAI Fast mode](https://learn.chatgpt.com/docs/agent-configuration/speed) · [OpenAI Pricing — Speed multipliers](https://learn.chatgpt.com/docs/pricing?codex-pricing-speed=fast)

## 4. Cyber Access

เป็นการกำหนดสิทธิ์สำหรับงานด้าน Cybersecurity โดยเฉพาะ

- **Standard** — สิทธิ์ทั่วไปตามค่าเริ่มต้น
- **Daybreak Blue / Red** — โปรแกรมสำหรับงาน Cybersecurity ที่ต้องได้รับสิทธิ์เพิ่มเติมจาก OpenAI

ในภาพมีเพียง Standard ให้เลือก สำหรับงานพัฒนาซอฟต์แวร์ทั่วไปใช้ค่าเดิมได้เลย

อ้างอิง [OpenAI API — Cyber Access Programs](https://developers.openai.com/api/reference/resources/responses/methods/create)

## 5. แล้วแต่ละระดับกินโควตาต่างกันกี่เท่า?

OpenAI ยังไม่ได้ประกาศตัวคูณตายตัวสำหรับ Reasoning แต่ละระดับของ Astra เพราะจำนวน token ที่ใช้ขึ้นอยู่กับความซับซ้อนของงานด้วย

ดังนั้นยังสรุปไม่ได้ว่า High กินมากกว่า Medium 2 เท่า หรือ Max กินมากกว่า High 3 เท่า ตัวเลขที่ยืนยันได้ชัดเจนคือ Fast มีอัตราการใช้งาน 2 เท่าของ Standard

## 6. ถ้าเป็น workflow ของ Mahiro ผมแนะนำแบบนี้

| งาน | Reasoning | Service Tier |
|---|---|---|
| ถามตอบทั่วไปเกี่ยวกับโค้ด | Medium | Standard |
| แก้ spacing, สี, typography | Low | Fast |
| Implement UI จาก Figma | High | Standard |
| งาน UI ที่ต้องการความละเอียดสูง | Extra High | Standard |
| สร้าง component ใหม่ | High | Standard |
| Implement feature เต็มระบบ | Extra High | Standard |
| Debug ปัญหาที่แก้หลายรอบไม่หาย | Max | Standard |
| Research และเปรียบเทียบเทคโนโลยี | High | Standard |
| Code review ก่อน merge | Extra High | Standard |
| Refactor หลาย module พร้อมกัน | Ultra | Standard |
| Migration ทั้งโปรเจกต์ | persistent | Standard |

**ถ้าให้ผมเลือกค่าเดียวสำหรับใช้เขียนโค้ดทุกวัน ผมเลือก High + Standard** เป็นจุดเริ่มต้น แล้วค่อยเพิ่มเมื่อเจองานยาก

จำง่าย ๆ คือ

- **Max** — คิดลึก
- **Ultra** — แบ่งงาน
- **persistent** — ทำยาว
- **Fast** — ประมวลผลเร็ว

ไม่จำเป็นต้องเปิด Ultra หรือ persistent ทิ้งไว้ตลอด เพราะงานเล็ก ๆ อาจเสียทั้งเวลาและโควตาเพิ่มโดยไม่ได้ผลลัพธ์ที่ดีขึ้นอย่างมีนัยสำคัญครับ
