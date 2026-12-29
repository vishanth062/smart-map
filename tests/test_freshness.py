import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
try:
    import numpy as np
    from update_freshness import classify,reflectance
except ImportError:
    np=None

@unittest.skipIf(np is None,'NumPy, Rasterio, PyProj and Shapely are required for freshness tests')
class FreshnessTests(unittest.TestCase):
    def test_thresholds_and_unscored_pixels(self):
        ndvi=np.array([[.19,.2,.5,.8,.1,.7]])
        trees=np.array([[.5,.5,0,0,.9,.01]])
        valid=np.array([[True,True,True,False,False,True]])
        self.assertEqual(classify(ndvi,trees,valid).tolist(),[[1,0,2,0,0,0]])
    def test_already_applied_boa_offset_is_not_subtracted_twice(self):
        source=np.ma.array([500,2000],mask=[False,False],dtype='uint16')
        asset={'raster:bands':[{'scale':.0001,'offset':-.1}]}
        result=reflectance(source,asset,{'earthsearch:boa_offset_applied':True,'s2:processing_baseline':'05.13'})
        np.testing.assert_allclose(result,[.05,.2],rtol=1e-6)
        with self.assertRaisesRegex(RuntimeError,'not verified'):
            reflectance(source,asset,{'earthsearch:boa_offset_applied':False,'s2:processing_baseline':'05.13'})
        with self.assertRaisesRegex(RuntimeError,'not verified'):
            reflectance(source,asset,{})
if __name__=='__main__':unittest.main()
