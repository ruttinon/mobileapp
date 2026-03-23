from datetime import datetime, timedelta
from typing import List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from . import repository, schemas, models, database
from services.backend.shared_state import resolve_project_id

class BillingService:
    def __init__(self, db: Session = None):
        # db is optional now, we prefer opening per-project session
        self.db_fallback = db
        # self.repo will be created on the fly or we update repo too.
        
    def _get_project_repo(self, project_id: str):
        from . import database
        session = database.get_project_session(project_id)
        return repository.BillingRepository(session), session

    def get_config(self, project_id: str) -> schemas.ConfigResponse:
        repo, session = self._get_project_repo(project_id)
        try:
            cfg = repo.get_config(project_id)
            if not cfg:
                return schemas.ConfigResponse(
                    project_id=project_id,
                    price_per_unit=5.0,
                    currency="THB",
                    vat_rate=7.0,
                    ft_rate=0.0,
                    updated_at=datetime.utcnow()
                )
            try:
                # Pydantic v2-compatible conversion
                return schemas.ConfigResponse.model_validate(cfg, from_attributes=True)
            except Exception:
                # Fallback manual mapping
                return schemas.ConfigResponse(
                    project_id=getattr(cfg, "project_id", project_id),
                    price_per_unit=getattr(cfg, "price_per_unit", 0.0),
                    currency=getattr(cfg, "currency", "THB"),
                    vat_rate=getattr(cfg, "vat_rate", 7.0),
                    ft_rate=getattr(cfg, "ft_rate", 0.0),
                    updated_at=getattr(cfg, "updated_at", datetime.utcnow()),
                    billing_day=getattr(cfg, "billing_day", 25),
                    cutoff_day=getattr(cfg, "cutoff_day", 20),
                    promptpay_phone=getattr(cfg, "promptpay_phone", "0812345678")
                )
        except Exception:
            # Complete fallback
            return schemas.ConfigResponse(
                project_id=project_id,
                price_per_unit=5.0,
                currency="THB",
                vat_rate=7.0,
                ft_rate=0.0,
                updated_at=datetime.utcnow()
            )
        finally:
            if session:
                session.close()

    def update_config(self, project_id: str, config: schemas.ConfigUpdate):
        repo, session = self._get_project_repo(project_id)
        try:
            return repo.update_config(project_id, config)
        finally:
            session.close()

    def calculate_sync(self, project_id: str, readings: dict):
        """
        Main logic to process real-time readings and update DailyUsage.
        """
        # Debug logging
        try:
            with open("services/backend/data/billing_debug.log", "a") as f:
                f.write(f"[{datetime.now()}] Syncing {project_id}, devices: {len(readings)}\n")
        except:
            pass
            
        repo, session = self._get_project_repo(project_id)
        try:
            # 1. Get Rates
            cfg = repo.get_config(project_id) # Using local repo instance
            if not cfg:
                # Helper to create if not exists inside update_config, but here we just need values
                # Create a temporary config object with defaults
                class MockConfig:
                    price_per_unit = 5.0
                    currency = "THB"
                    vat_rate = 7.0
                    ft_rate = 0.0
                cfg = MockConfig()

            today = datetime.now().strftime("%Y-%m-%d")
            
            # 2. Get existing state for today to efficiently update
            existing_today = {r.device_id: r for r in repo.get_daily_usage(project_id, today)}

            for device_id, data in readings.items():
                values = data.get("values", {})
                ae = None
                # Extract Energy
    
                for k in ["ActiveEnergy_kWh", "ActiveEnergy", "TotalActiveEnergy", "kWh", "energy_active", "Active Energy", "Import Active Energy"]:
                    if k in values and values[k] is not None:
                        try:
                            ae = float(values[k])
                            break
                        except:
                            pass
                
                if ae is None:
                    # Try case-insensitive search
                    for k, v in values.items():
                        if "energy" in k.lower() and "active" in k.lower():
                            try:
                                ae = float(v)
                                break
                            except:
                                pass
                
                if ae is None:
                    continue
                
                # DEBUG: Log the value
                try:
                    with open("services/backend/data/billing_debug.log", "a") as f:
                        f.write(f"  [DEBUG] Device {device_id}: ActiveEnergy = {ae}\n")
                except:
                    pass
    
                # Logic
                meter_start = ae
                meter_end = ae
                energy_used = 0.0
    
                if device_id in existing_today:
                    rec = existing_today[device_id]
                    meter_start = rec.meter_start
                    # Reset check (unlikely with accumulators, but safe to have)
                    if ae < meter_start:
                        meter_start = ae
                    
                    meter_end = ae
                    energy_used = max(0, meter_end - meter_start)
                else:
                    # Cold start for today. Check for yesterday/previous day
                    # Use 'repo' to call get_last_usage. BillingRepository needs to support it. 
                    # Assuming repo.get_last_usage exists (it was used as self.repo.get_last_usage before)
                    last_rec = repo.get_last_usage(project_id, str(device_id), today)
                    if last_rec:
                        # Continuity: Today's start = Previous end
                        meter_start = last_rec.meter_end
                        # Handle rollover or meter replacement case
                        if ae < meter_start:
                             # Assume meter reset or new meter, start fresh from current
                             meter_start = ae
                    else:
                        # Brand new device, never seen before
                        meter_start = ae
                    
                    meter_end = ae
                    energy_used = max(0, meter_end - meter_start)
    
                # Calculate Cost with FT and VAT
                # Formula: Energy * (Base + FT) * (1 + VAT/100)
                base_price = cfg.price_per_unit or 0.0
                ft = cfg.ft_rate or 0.0
                vat_mul = 1 + ((cfg.vat_rate or 7.0) / 100.0)
                
                unit_price = base_price + ft
                cost = energy_used * unit_price * vat_mul
    
                repo.upsert_daily_usage({
                    "project_id": project_id,
                    "device_id": str(device_id),
                    "date": today,
                    "meter_start": meter_start,
                    "meter_end": meter_end,
                    "energy_used": energy_used,
                    "cost": cost,
                    "price_snapshot": cfg.price_per_unit
                })

        except Exception as e:
            print(f"Sync Billing Error: {e}")
            try:
                with open("services/backend/data/billing_debug.log", "a") as f:
                    f.write(f"ERROR: {e}\n")
            except:
                pass
        finally:
            session.close()

    def generate_invoices(self, project_id: str):
        """
        Generate monthly invoices based on CUT-OFF DATE and BILLING DAY.
        """
        repo, session = self._get_project_repo(project_id)
        try:
            cfg = repo.get_config(project_id)
            if not cfg:
                return []
            
            now = datetime.now()
            # In a real system, this would run on 'billing_day'
            # For now, let's assume it generates for the current billing month
            billing_month = now.strftime("%Y-%m")
            
            # Check if invoices already exist for this month to avoid duplicates
            existing = repo.get_all_invoices(project_id)
            if any(inv.billing_month == billing_month for inv in existing):
                # Already generated for this month
                return [inv for inv in existing if inv.billing_month == billing_month]

            # Calculate period based on cutoff_day
            cutoff_day = cfg.cutoff_day or 20
            
            # Period: Last Month (cutoff_day + 1) to This Month (cutoff_day)
            last_month_start = (now.replace(day=1) - timedelta(days=1)).replace(day=cutoff_day + 1)
            this_month_end = now.replace(day=cutoff_day)
            
            start_date = last_month_start.strftime("%Y-%m-%d")
            end_date = this_month_end.strftime("%Y-%m-%d")
            
            # Aggregate usage for the billing period
            agg = repo.get_usage_range(project_id, start_date, end_date)
            
            invoices = []
            # Calculate Due Date: Next Month's due_day
            next_month = (now.replace(day=1) + timedelta(days=32)).replace(day=cfg.due_day or 5)
            due_date_str = next_month.strftime("%Y-%m-%d")
            
            for item in agg:
                if item.total_cost <= 0:
                    continue
                    
                inv_data = {
                    "project_id": project_id,
                    "target_id": item.device_id,
                    "target_name": f"Meter {item.device_id}",
                    "scope": "device",
                    "billing_month": billing_month,
                    "amount": round(item.total_cost, 2),
                    "due_date": due_date_str
                }
                inv = repo.create_invoice(inv_data)
                invoices.append(inv)
            
            return invoices
        finally:
            session.close()

    def check_upcoming_bills(self, project_id: str):
        """
        Check for bills that are near due and send notifications.
        """
        from services.backend.api.notification.notification_router import create_notification_internal
        
        repo, session = self._get_project_repo(project_id)
        try:
            invoices = repo.get_all_invoices(project_id)
            now = datetime.now()
            
            for inv in invoices:
                if inv.status in [models.PaymentStatus.PAID, models.PaymentStatus.CANCELLED, models.PaymentStatus.PENDING_VERIFICATION]:
                    continue
                
                due_dt = datetime.strptime(inv.due_date, "%Y-%m-%d")
                diff = (due_dt - now).days
                
                # Notification logic
                title = f"แจ้งเตือนค่าบริการ: {inv.target_name}"
                msg = f"โปรเจกต์: {project_id}\nประเภทบิล: {inv.scope}\nยอดที่ต้องชำระ: {inv.amount:,.2f} {cfg.currency if 'cfg' in locals() else 'THB'}\nวันครบกำหนด: {inv.due_date}"
                
                if diff == 3:
                    create_notification_internal(None, project_id, f"* {title} (อีก 3 วัน)", msg, "info")
                elif diff == 2:
                    create_notification_internal(None, project_id, f"* {title} (อีก 2 วัน)", msg, "warning")
                elif diff == 1:
                    create_notification_internal(None, project_id, f"* {title} (วันสุดท้าย!)", msg, "alert")
                elif diff < 0:
                    create_notification_internal(None, project_id, f"* {title} (เกินกำหนดชำระ)", msg, "error")
        finally:
            session.close()

    def update_invoice_statuses(self, project_id: str):
        """
        Update statuses for all invoices in a project based on current date.
        """
        repo, session = self._get_project_repo(project_id)
        try:
            invoices = repo.get_all_invoices(project_id)
            now = datetime.now()
            today_str = now.strftime("%Y-%m-%d")
            
            for inv in invoices:
                if inv.status in [models.PaymentStatus.PAID, models.PaymentStatus.CANCELLED, models.PaymentStatus.PENDING_VERIFICATION]:
                    continue
                
                due_dt = datetime.strptime(inv.due_date, "%Y-%m-%d")
                diff = (due_dt - now).days
                
                new_status = inv.status
                if today_str > inv.due_date:
                    new_status = models.PaymentStatus.OVERDUE
                elif diff <= 3:
                    new_status = models.PaymentStatus.NEAR_DUE
                else:
                    new_status = models.PaymentStatus.DUE
                
                if new_status != inv.status:
                    inv.status = new_status
            
            session.commit()
        finally:
            session.close()
        # Note: Keep status updater focused; invoice generation handled separately.

    def get_invoices(self, project_id: str):
        repo, session = self._get_project_repo(project_id)
        try:
            items = repo.get_invoices(project_id)
            if not items or len(items) == 0:
                try:
                    gen = self.generate_invoices(project_id)
                    if gen and len(gen) > 0:
                        items = repo.get_invoices(project_id)
                except Exception as e:
                    print(f"[BILLING] Auto-generate invoices failed: {e}")
            return items
        finally:
            session.close()

    def get_payments(self, project_id: str):
        repo, session = self._get_project_repo(project_id)
        try:
            return repo.get_payments(project_id)
        finally:
            session.close()

    # -----------------------------
    # Payment Transaction helpers
    # -----------------------------
    def create_payment_transaction(self, project_id: str, invoice_id: int, amount: float, phone: str, metadata: dict = None):
        repo, session = self._get_project_repo(project_id)
        try:
            tx = repo.create_payment_transaction({
                'project_id': project_id,
                'invoice_id': invoice_id,
                'amount': amount,
                'currency': 'THB',
                'type': 'promptpay',
                'metadata': {'phone': phone, **(metadata or {})}
            })
            return tx
        finally:
            session.close()

    def get_payment_transaction(self, tx_id: str, project_id: str = None):
        # project_id optional filter
        repo, session = self._get_project_repo(resolve_project_id(project_id))
        try:
            return repo.get_payment_transaction(tx_id)
        finally:
            session.close()

    def list_payment_transactions(self, project_id: str = None):
        repo, session = self._get_project_repo(resolve_project_id(project_id))
        try:
            return repo.list_payment_transactions(project_id)
        finally:
            session.close()

    def set_transaction_status_pending_review(self, tx_id: str):
        repo, session = self._get_project_repo(None)
        try:
            return repo.update_payment_transaction_status(tx_id, 'pending_review')
        finally:
            session.close()

    def confirm_payment_transaction(self, tx_id: str, confirmed_by: str = None, ref_no: str = None):
        repo, session = self._get_project_repo(None)
        try:
            tx = repo.get_payment_transaction(tx_id)
            if not tx:
                raise ValueError('Transaction not found')
            # Mark transaction as successful
            repo.update_payment_transaction_status(tx_id, 'successful', ref_no=ref_no)
            # Create a Payment record linked to invoice
            if tx.invoice_id:
                from . import schemas as sch
                pay = sch.PaymentRecord(invoice_id=tx.invoice_id, amount=tx.amount, method='promptpay', ref_no=ref_no or tx.id)
                repo.record_payment(pay)
            return tx
        finally:
            session.close()

    def record_payment(self, payment: schemas.PaymentRecord):
        repo, session = self._get_project_repo(payment.project_id)
        res = repo.record_payment(payment)
        try:
            inv = repo.db.query(models.Invoice).filter(models.Invoice.id == payment.invoice_id).first()
            if inv and inv.status == models.PaymentStatus.PAID:
                pid = inv.project_id
                target_dev = inv.target_id
                # Read current Active Energy from shared READINGS
                from services.backend.shared_state import READINGS
                ae = None
                proj_map = READINGS.get(pid, {})
                rec = proj_map.get(str(target_dev)) or {}
                vals = rec.get("values") or {}
                for k in ["ActiveEnergy_kWh", "ActiveEnergy", "TotalActiveEnergy", "kWh", "energy_active"]:
                    if k in vals and vals[k] is not None:
                        try:
                            ae = float(vals[k])
                            break
                        except:
                            pass
                if ae is None:
                    # Fallback to 0 baseline if meter not readable at this instant
                    ae = 0.0
                cfg = self.get_config(pid)
                repo.reset_today_baseline(pid, target_dev, ae, (cfg.price_per_unit or 0.0))
        except Exception as e:
            print(f"[BILLING] Baseline reset failed: {e}")
        finally:
            session.close()
        return res

    def check_overdue_and_cutoff(self, project_id: str):
        """
        Check for overdue invoices and trigger cutoff if necessary.
        User Rule: "If overdue > X days (e.g. 7), cut off DO1/2, Alarm 1/2, Digital Input 1/2".
        Cutoff means: Turn OFF.
        With Inverted Low logic: OFF = Write 1.
        """
        # 1. Get Unpaid Invoices
        invoices = self.get_invoices(project_id)
        unpaid = [inv for inv in invoices if inv.status != 'paid']
        
        cutoff_triggered = False
        
        now = datetime.now()
        overdue_threshold_days = 7 # Configurable?
        
        for inv in unpaid:
            if not inv.due_date:
                continue
            
            # Simple date parse
            try:
                due_dt = datetime.strptime(str(inv.due_date), "%Y-%m-%d")
                delta = (now - due_dt).days
                
                if delta > overdue_threshold_days:
                    cutoff_triggered = True
                    break
            except:
                pass
        
        if cutoff_triggered:
            print(f"[BILLING] Overdue detected for {project_id}. Triggering CUTOFF.")
            from services.backend.api.control.models import ControlDescriptor
            from services.backend.api.control.service import control_service
            
            # Devices to cut? We need to know WHICH device. 
            # The prompt implies "The System" or specific devices associated with the bill.
            # Ideally each invoice targets a device.
            # "Target Name": Device X.
            
            # If cutoff triggered, we might want to cut ALL devices in project? or just the one with overdue bill?
            # Safe bet: Cut the device associated with the invoice.
            
            for inv in unpaid:
                 try:
                    due_dt = datetime.strptime(str(inv.due_date), "%Y-%m-%d")
                    if (now - due_dt).days > overdue_threshold_days:
                        # Cut off THIS device
                        target_dev = inv.target_id
                        print(f"[BILLING] Cutting off Device {target_dev} due to Invoice {inv.id}")
                        
                        targets = ["digital_output_1", "digital_output_2", "alarm_relay_1", "alarm_relay_2"]
                        for t in targets:
                            desc = ControlDescriptor(
                                device_id=target_dev,
                                control_target=t,
                                control_mode="manual",
                                action="OFF", # Logic handle: OFF -> 1 (Active Low)
                                reason="Overdue Bill Auto-Cutoff",
                                operator="system"
                            )
                            control_service.execute_control(desc)
                 except Exception as e:
                     print(f"[BILLING] Error executing cutoff: {e}")
        else:
             print(f"[BILLING] No overdue bills for {project_id}.")

    def get_dashboard_summary(self, project_id: str):
        repo, session = self._get_project_repo(project_id)
        try:
            now = datetime.now()
            today_str = now.strftime("%Y-%m-%d")
            
            # Today
            today_usage = repo.get_daily_usage(project_id, today_str)
            today_units = sum(u.energy_used for u in today_usage)
            today_cost = sum(u.cost for u in today_usage)
            
            # Cycle since last payment
            last_paid_at = repo.get_last_payment_date(project_id)
            # If no payment, use month start
            cycle_start = None
            if last_paid_at:
                cycle_start = last_paid_at.strftime("%Y-%m-%d")
            else:
                cycle_start = now.strftime("%Y-%m-01")

            # Aggregate since cycle_start to today
            cycle_results = session.query(
                models.DailyUsage.date,
                func.sum(models.DailyUsage.energy_used).label("total_energy"),
                func.sum(models.DailyUsage.cost).label("total_cost")
            ).filter(
                models.DailyUsage.project_id == project_id,
                models.DailyUsage.date >= cycle_start,
                models.DailyUsage.date <= today_str
            ).group_by(models.DailyUsage.date).all()
            month_units = sum(r.total_energy or 0 for r in cycle_results)
            month_cost = sum(r.total_cost or 0 for r in cycle_results)
            
            # --- Compare vs Last Month (Same Period) ---
            # Current: YYYY-MM-01 ... YYYY-MM-DD
            # Previous: (YYYY-MM-1)-01 ... (YYYY-MM-1)-DD
            
            # 1. Get Start of Current Month
            curr_month_start = now.replace(day=1)
            
            # 2. Get Start of Previous Month
            # (First day of current month - 1 day) gives last day of prev month. 
            # Then replace day=1 to get start.
            last_day_prev = curr_month_start - timedelta(days=1)
            prev_month_start = last_day_prev.replace(day=1)
            
            # 3. Get End of Previous Month Period
            # Min of (Today's Day, Last Day of Prev Month)
            target_day = min(now.day, last_day_prev.day)
            prev_month_end = prev_month_start.replace(day=target_day)
            
            prev_start_str = prev_month_start.strftime("%Y-%m-%d")
            prev_end_str = prev_month_end.strftime("%Y-%m-%d")
            
            prev_usage_val = session.query(func.sum(models.DailyUsage.energy_used))\
                .filter(
                    models.DailyUsage.project_id == project_id,
                    models.DailyUsage.date >= prev_start_str,
                    models.DailyUsage.date <= prev_end_str
                ).scalar() or 0.0

            compare_percent = 0.0
            if prev_usage_val > 0:
                diff = month_units - prev_usage_val
                compare_percent = (diff / prev_usage_val) * 100.0
                
            # --- Target kWh ---
            # Default to 500 if not configured. 
            # ideally, we should fetch from models.BillingConfig if we add a column later.
            target_kwh = 500.0 
            
            return {
                "today_units": today_units,
                "today_money": today_cost,
                "month_units": month_units,
                "month_money": month_cost,
                "target_kwh": target_kwh,
                "compare_percent": round(compare_percent, 1)
            }
        finally:
            session.close()

    def get_usage_history(self, project_id: str, days: int = 7, start: str = None, end: str = None):
        """
        Get aggregated usage/cost for the last N days (including today),
        OR for a specific date range if start/end are provided (YYYY-MM-DD).
        Returns list of { "date": "YYYY-MM-DD", "total_energy": X, "total_cost": Y }
        """
        repo, session = self._get_project_repo(project_id)
        try:
            if start and end:
                start_str = start
                end_str = end
                start_date = datetime.strptime(start, "%Y-%m-%d")
                end_date = datetime.strptime(end, "%Y-%m-%d")
            else:
                end_date = datetime.now()
                start_date = end_date - timedelta(days=days-1)
                start_str = start_date.strftime("%Y-%m-%d")
                end_str = end_date.strftime("%Y-%m-%d")
            
            # Use 'session' directly or 'repo.db' (repo.db == session)
            results = session.query(
                models.DailyUsage.date,
                func.sum(models.DailyUsage.energy_used).label("total_energy"),
                func.sum(models.DailyUsage.cost).label("total_cost")
            ).filter(
                models.DailyUsage.project_id == project_id,
                models.DailyUsage.date >= start_str,
                models.DailyUsage.date <= end_str
            ).group_by(models.DailyUsage.date).order_by(models.DailyUsage.date).all()
            
            # Fill missing days with 0
            history_map = {r.date: r for r in results}
            final_data = []
            
            current = start_date
            while current <= end_date:
                d_str = current.strftime("%Y-%m-%d")
                row = history_map.get(d_str)
                final_data.append({
                    "date": d_str,
                    "total_energy": row.total_energy if row else 0.0,
                    "total_cost": row.total_cost if row else 0.0
                })
                current += timedelta(days=1)
            
            return final_data
        finally:
            if session:
                session.close()
