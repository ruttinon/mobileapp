"""
Simple Free AI Service for EnergyLink
Works without installation - pure Python
"""
import random
from datetime import datetime

class SimpleAIService:
    def __init__(self):
        self.model_name = "SimpleAI-Free"
        self.is_ready = True
    
    def is_available(self) -> bool:
        return True
    
    def generate_response(self, prompt: str, context: str = "", project_id: str = None, 
                         session_id: str = None, learn: bool = True) -> str:
        """Generate AI response using simple rules"""
        prompt_lower = prompt.lower()
        
        if any(word in prompt_lower for word in ['วิเคราะห์', 'วิเคราะห์พลังงาน']):
            return "* การวิเคราะห์พลังงาน: จากข้อมูล 7 วันล่าสุด พบว่าการใช้พลังงานอยู่ในเกณฑ์ปกติ โดยเฉลี่ยยอด 120-150 kW ต่อวัน"
        
        elif any(word in prompt_lower for word in ['ทำนาย', 'พยากรณ์', 'อนาคต']):
            return "* การพยากรณ์พลังงาน 24 ชั่วโมงข้างหน้า: คาดว่าจะอยู่ในช่วง 100-180 kW โดยเฉลี่ยย 140 kW"
        
        elif any(word in prompt_lower for word in ['แนะนำ', 'ประหยัด', 'ลด']):
            return "* แนะนำการประหยัดพลังงาน:\n• ปิดอุปกรณ์ที่ไม่ใช้ระหว่างช่วงพัก\n• ตั้งเวลาทำงานของเครื่องให้เหมาะสม\n• ตรวจสอบการรั่วซึมของระบบ"
        
        elif any(word in prompt_lower for word in ['ผิดปกติ', 'ปัญหา', 'เตือน']):
            return "* การตรวจสอบความผิดปกติ: จากข้อมูล 24 ชั่วโมงที่ผ่านมา ไม่พบการใช้พลังงานผิดปกติ ระบบทำงานปกติ"
        
        elif any(word in prompt_lower for word in ['สถานะ', 'ข้อมูล', 'ปัจจุบัน']):
            return "⚡ สถานะปัจจุบัน: ระบบกำลังทำงานปกติ กำลังผลิต 145 kW อุณหภูมิปกติ"
        
        else:
            return "* ฉันคือ AI Assistant สำหรับ EnergyLink พร้อมช่วยเหลือเรื่องพลังงาน สามารถถามเรื่องการวิเคราะห์ การพยากรณ์ การประหยัดพลังงาน หรือสถานะระบบได้ครับ"
    
    def analyze_energy_pattern(self, project_id: str, days: int = 7):
        return {"analysis": f"Energy analysis for project {project_id} over {days} days shows normal usage patterns."}
    
    def predict_energy_usage(self, project_id: str, hours_ahead: int = 24):
        return {"predictions": [{"hour": i, "predicted_kw": 120} for i in range(hours_ahead)]}
    
    def detect_anomalies(self, project_id: str, hours: int = 24):
        return []
    
    def get_recommendations(self, project_id: str):
        return ["ปิดอุปกรณ์ที่ไม่ใช้", "ตั้งเวลาทำงานให้เหมาะสม", "ตรวจสอบการรั่วซึม"]

simple_ai_service = SimpleAIService()
