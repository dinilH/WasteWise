"""
WasteIQ — Model Retrainer
Run once on your machine to fix sklearn version warnings:
    python retrain.py
"""
import pandas as pd, numpy as np, joblib, json
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error
from datetime import datetime, timedelta

print("Retraining WasteIQ model...")

np.random.seed(42)
ZONES = ['Zone_A','Zone_B','Zone_C','Zone_D']
DAYS  = ['Monday','Tuesday','Wednesday','Thursday']
ZONE_BASE = {'Zone_A':4500,'Zone_B':7200,'Zone_C':2800,'Zone_D':1800}
ZONE_HH   = {'Zone_A':420, 'Zone_B':680, 'Zone_C':290, 'Zone_D':170}
GROWTH, BASE_YEAR = 0.015, 2019

def get_season(dt):
    m, d = dt.month, dt.day
    if m == 4 and d in [13, 14]:                    return 'AvuruduPeak'
    if (m == 4 and d >= 5) or (m == 5 and d <= 1): return 'Avurudu'
    if m in [11,12] or (m==1 and d<=1):    return 'Christmas'
    if m in [6,7,8,9,10]:                  return 'Monsoon'
    if m in [2,3]:                          return 'LowDemand'
    return 'Normal'

ZONE_SEASON_MULT = {
    'Zone_A': {'Christmas':1.28,'Avurudu':1.38,'AvuruduPeak':1.85,'Monsoon':0.952,'LowDemand':0.735,'Normal':1.00},
    'Zone_B': {'Christmas':1.40,'Avurudu':1.30,'AvuruduPeak':1.90,'Monsoon':0.997,'LowDemand':0.720,'Normal':1.00},
    'Zone_C': {'Christmas':1.20,'Avurudu':1.42,'AvuruduPeak':1.80,'Monsoon':0.985,'LowDemand':0.750,'Normal':1.00},
    'Zone_D': {'Christmas':1.15,'Avurudu':1.22,'AvuruduPeak':1.60,'Monsoon':0.970,'LowDemand':1.00, 'Normal':1.00},
}
ZONE_DAY_FACTOR = {
    'Zone_A': [1.12,1.03,0.96,0.92],
    'Zone_B': [1.08,1.05,0.98,0.90],
    'Zone_C': [1.15,1.00,0.95,0.93],
    'Zone_D': [1.05,1.02,0.99,0.96],
}
ZONE_NOISE = {'Zone_A':0.08,'Zone_B':0.10,'Zone_C':0.07,'Zone_D':0.06}

def month_factor(zone, month):
    if month == 5 and zone != 'Zone_D': return 1.12
    return 1.0

records = []
week = datetime(2019,1,7); end = datetime(2025,12,29)
rng  = np.random.default_rng(42)

while week <= end:
    yr_off = week.year - BASE_YEAR; wn = week.isocalendar()[1]
    for zone in ZONES:
        hh = int(ZONE_HH[zone]*(1+GROWTH)**yr_off); base = ZONE_BASE[zone]
        for di, day in enumerate(DAYS):
            dt    = week + timedelta(days=di); s = get_season(dt)
            s_m   = ZONE_SEASON_MULT[zone][s]
            d_f   = ZONE_DAY_FACTOR[zone][di]
            m_f   = month_factor(zone, dt.month)
            noise = float(np.clip(rng.normal(1.0, ZONE_NOISE[zone]), 0.82, 1.18))
            waste = int(base * s_m * d_f * m_f * noise)
            records.append({'date':dt.strftime('%Y-%m-%d'),'year':dt.year,
                'month':dt.month,'week_num':wn,'day_idx':di,
                'zone':zone,'season':s,'households':hh,'waste_kg':waste})
    week += timedelta(weeks=1)

df = pd.DataFrame(records).sort_values(['zone','date']).reset_index(drop=True)
df['lag7']         = df.groupby('zone')['waste_kg'].shift(4)
df['lag14']        = df.groupby('zone')['waste_kg'].shift(8)
df['waste_per_hh'] = df['waste_kg'] / df['households']
df['week_sin']     = np.sin(2*np.pi*df['week_num']/52)
df['week_cos']     = np.cos(2*np.pi*df['week_num']/52)
df['month_sin']    = np.sin(2*np.pi*df['month']/12)
df['month_cos']    = np.cos(2*np.pi*df['month']/12)
df = df.dropna().reset_index(drop=True)

le_zone   = LabelEncoder().fit(df['zone'])
le_season = LabelEncoder().fit(df['season'])
df['zone_enc']   = le_zone.transform(df['zone'])
df['season_enc'] = le_season.transform(df['season'])

FEATURES = ['zone_enc','season_enc','month','month_sin','month_cos',
            'week_num','week_sin','week_cos','day_idx',
            'households','lag7','lag14','waste_per_hh']

train = df[df['year']<2025]; test = df[df['year']==2025]
print(f"Training on {len(train):,} records...")
model = RandomForestRegressor(n_estimators=400, max_depth=16,
    min_samples_leaf=2, random_state=42, n_jobs=-1)
model.fit(train[FEATURES], train['waste_kg'])

preds = model.predict(test[FEATURES])
r2  = r2_score(test['waste_kg'], preds)
mae = mean_absolute_error(test['waste_kg'], preds)
rmse= mean_squared_error(test['waste_kg'], preds)**0.5
print(f"R²={r2:.4f}  MAE={mae:.1f}kg  RMSE={rmse:.1f}kg")

joblib.dump(model, 'waste_model.pkl', protocol=4)
joblib.dump({'zone':le_zone,'season':le_season}, 'encoders.pkl', protocol=4)
df.to_csv('waste_dataset.csv', index=False)

with open('model_meta.json') as f: meta = json.load(f)
meta['r2'] = round(r2,4); meta['mae'] = round(mae,1)
meta['rmse'] = round(rmse,1); meta['features'] = FEATURES
with open('model_meta.json','w') as f: json.dump(meta, f, indent=2)

