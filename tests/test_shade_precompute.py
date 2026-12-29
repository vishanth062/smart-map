import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
try:
    import numpy as np
    from precompute_pilot_shade import shade_samples
except ImportError:
    np=None

@unittest.skipIf(np is None,'NumPy and PyProj are required for the GIS preprocessing tests')
class ShadeTests(unittest.TestCase):
    def test_tree_overhead_is_shaded_at_midday(self):
        canopy=np.zeros((100,100));building=np.zeros((100,100));canopy[50,50]=5
        result=shade_samples(np.array([50.5]),np.array([49.5]),canopy,building,0,100,1,90,85,20)
        self.assertTrue(result[0])
    def test_obstacle_casts_shadow_away_from_the_sun(self):
        canopy=np.zeros((100,100));building=np.zeros((100,100));building[50,60]=20
        x=np.array([50.5,70.5]);y=np.array([49.5,49.5])
        morning=shade_samples(x,y,canopy,building,0,100,1,90,45,25)
        evening=shade_samples(x,y,canopy,building,0,100,1,270,45,25)
        self.assertEqual(morning.tolist(),[True,False])
        self.assertEqual(evening.tolist(),[False,True])
    def test_missing_canopy_is_not_treated_as_sun(self):
        canopy=np.zeros((10,10));canopy[2,2]=-99
        with self.assertRaisesRegex(ValueError,'incomplete'):
            shade_samples(np.array([5.]),np.array([5.]),canopy,np.zeros((10,10)),0,10,1,90,45)
        canopy[2,2]=np.nan
        with self.assertRaisesRegex(ValueError,'incomplete'):
            shade_samples(np.array([5.]),np.array([5.]),canopy,np.zeros((10,10)),0,10,1,90,45)
if __name__=='__main__':unittest.main()
